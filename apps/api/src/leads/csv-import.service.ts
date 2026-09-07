import { Injectable } from '@nestjs/common';
import { PrismaClient, LeadImportStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service.js';

const prisma = new PrismaClient();

export type ImportJobView = {
  id: string;
  organizationId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total: number;
  imported: number;
  duplicates: number;
  errors: string[];
  createdAt: string;
  completedAt?: string;
};

@Injectable()
export class CsvImportService {
  constructor(private readonly notifications: NotificationsService) {}

  async processImport(organizationId: string, userId: string, csvContent: string, columnMapping: Record<string, string>) {
    const job = await prisma.leadImportJob.create({
      data: {
        organizationId,
        userId,
        status: LeadImportStatus.processing,
      },
    });

    void this.runImport(job.id, organizationId, userId, csvContent, columnMapping);

    return { jobId: job.id, status: 'processing' as const };
  }

  /**
   * Dry-run validation — never writes leads or jobs.
   * Duplicate policy is skip-only (matches processImport).
   */
  async validateImport(
    organizationId: string,
    csvContent: string,
    columnMapping: Record<string, string>,
  ): Promise<{
    total: number;
    valid: number;
    duplicates: number;
    invalid: number;
    sampleErrors: string[];
  }> {
    const lines = csvContent.trim().split('\n');
    if (lines.length < 2) {
      return {
        total: 0,
        valid: 0,
        duplicates: 0,
        invalid: 1,
        sampleErrors: ['CSV must have at least a header and one data row'],
      };
    }

    const headerLine = lines[0];
    if (!headerLine) {
      return {
        total: 0,
        valid: 0,
        duplicates: 0,
        invalid: 1,
        sampleErrors: ['CSV header row is missing'],
      };
    }

    const headers = headerLine.split(',').map((h) => h.trim().replace(/"/g, ''));
    const rows = lines.slice(1);
    const phoneField = Object.entries(columnMapping).find(([, v]) => v === 'phone')?.[0] ?? 'phone';
    const firstNameField = Object.entries(columnMapping).find(([, v]) => v === 'firstName')?.[0] ?? 'firstName';
    const lastNameField = Object.entries(columnMapping).find(([, v]) => v === 'lastName')?.[0] ?? 'lastName';

    let valid = 0;
    let duplicates = 0;
    let invalid = 0;
    const sampleErrors: string[] = [];
    const seenPhones = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const line = rows[i];
      if (!line?.trim()) continue;
      const values = this.parseCsvRow(line);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || '';
      });

      const phone = row[phoneField] || '';
      const firstName = row[firstNameField] || '';
      const lastName = row[lastNameField] || '';

      if (!phone || !firstName || !lastName) {
        invalid++;
        if (sampleErrors.length < 20) {
          sampleErrors.push(`Row ${i + 2}: missing required field (phone, firstName, or lastName)`);
        }
        continue;
      }

      const phoneNormalized = this.normalizePhone(phone);
      if (seenPhones.has(phoneNormalized)) {
        duplicates++;
        continue;
      }
      seenPhones.add(phoneNormalized);

      const existing = await prisma.lead.findFirst({
        where: { organizationId, phoneNormalized, deletedAt: null },
        select: { id: true },
      });
      if (existing) {
        duplicates++;
        continue;
      }

      valid++;
    }

    return {
      total: rows.filter((r) => r?.trim()).length,
      valid,
      duplicates,
      invalid,
      sampleErrors,
    };
  }

  private async runImport(
    jobId: string,
    organizationId: string,
    userId: string,
    csvContent: string,
    columnMapping: Record<string, string>,
  ) {
    try {
      const lines = csvContent.trim().split('\n');
      if (lines.length < 2) {
        await this.failJob(jobId, ['CSV must have at least a header and one data row'], userId, organizationId);
        return;
      }

      const headerLine = lines[0];
      if (!headerLine) {
        await this.failJob(jobId, ['CSV header row is missing'], userId, organizationId);
        return;
      }

      const headers = headerLine.split(',').map((h) => h.trim().replace(/"/g, ''));
      const rows = lines.slice(1);

      await prisma.leadImportJob.update({
        where: { id: jobId },
        data: { totalRows: rows.length },
      });

      const phoneField = Object.entries(columnMapping).find(([, v]) => v === 'phone')?.[0] ?? 'phone';
      const firstNameField = Object.entries(columnMapping).find(([, v]) => v === 'firstName')?.[0] ?? 'firstName';
      const lastNameField = Object.entries(columnMapping).find(([, v]) => v === 'lastName')?.[0] ?? 'lastName';
      const companyField = Object.entries(columnMapping).find(([, v]) => v === 'company')?.[0] ?? 'company';
      const emailField = Object.entries(columnMapping).find(([, v]) => v === 'email')?.[0] ?? 'email';

      let imported = 0;
      let duplicates = 0;
      const errors: string[] = [];

      for (let i = 0; i < rows.length; i++) {
        const line = rows[i];
        if (!line) continue;
        const values = this.parseCsvRow(line);
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        const phone = row[phoneField] || '';
        const firstName = row[firstNameField] || '';
        const lastName = row[lastNameField] || '';

        if (!phone || !firstName || !lastName) {
          errors.push(`Row ${i + 2}: missing required field (phone, firstName, or lastName)`);
          continue;
        }

        const phoneNormalized = this.normalizePhone(phone);
        const email = row[emailField] || '';
        const emailNormalized = email ? email.toLowerCase() : null;

        const existing = await prisma.lead.findFirst({
          where: { organizationId, phoneNormalized, deletedAt: null },
        });

        if (existing) {
          duplicates++;
          continue;
        }

        try {
          await prisma.lead.create({
            data: {
              organizationId,
              firstName,
              lastName,
              company: row[companyField] || null,
              phone,
              phoneNormalized,
              email: email || null,
              emailNormalized: emailNormalized || null,
              source: 'csv_import',
            },
          });
          imported++;
        } catch (err) {
          errors.push(`Row ${i + 2}: ${(err as Error).message}`);
        }

        if (i % 10 === 0) {
          await prisma.leadImportJob.update({
            where: { id: jobId },
            data: {
              imported,
              skipped: duplicates,
              errors: errors.length,
              errorDetails: errors.slice(-10),
            },
          });
        }
      }

      await prisma.leadImportJob.update({
        where: { id: jobId },
        data: {
          status: LeadImportStatus.completed,
          imported,
          skipped: duplicates,
          errors: errors.length,
          errorDetails: errors.slice(0, 50),
          completedAt: new Date(),
        },
      });

      await this.notifications.create({
        userId,
        organizationId,
        type: 'import_complete',
        title: 'Lead import completed',
        body: `${imported} imported, ${duplicates} duplicates skipped`,
        href: '/app/leads',
        metadata: { jobId, imported, duplicates },
      });
    } catch (err) {
      await this.failJob(jobId, [(err as Error).message], userId, organizationId);
    }
  }

  async getJobStatus(jobId: string, organizationId: string | null, userRole: string): Promise<ImportJobView | null> {
    const job = await prisma.leadImportJob.findUnique({ where: { id: jobId } });
    if (!job) return null;
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && job.organizationId !== organizationId) {
      return null;
    }
    return this.toView(job);
  }

  private toView(job: {
    id: string;
    organizationId: string;
    status: LeadImportStatus;
    totalRows: number;
    imported: number;
    skipped: number;
    errors: number;
    errorDetails: unknown;
    createdAt: Date;
    completedAt: Date | null;
  }): ImportJobView {
    const errorList = Array.isArray(job.errorDetails)
      ? (job.errorDetails as string[])
      : typeof job.errorDetails === 'object' && job.errorDetails !== null
        ? Object.values(job.errorDetails as Record<string, string>)
        : [];
    return {
      id: job.id,
      organizationId: job.organizationId,
      status: job.status,
      total: job.totalRows,
      imported: job.imported,
      duplicates: job.skipped,
      errors: errorList.length ? errorList : job.errors > 0 ? [`${job.errors} row error(s)`] : [],
      createdAt: job.createdAt.toISOString(),
      ...(job.completedAt ? { completedAt: job.completedAt.toISOString() } : {}),
    };
  }

  private async failJob(jobId: string, errors: string[], userId?: string, organizationId?: string) {
    await prisma.leadImportJob.update({
      where: { id: jobId },
      data: {
        status: LeadImportStatus.failed,
        errors: errors.length,
        errorDetails: errors,
        completedAt: new Date(),
      },
    });

    if (userId && organizationId) {
      await this.notifications.create({
        userId,
        organizationId,
        type: 'import_failed',
        title: 'Lead import failed',
        body: errors[0] ?? 'Import failed',
        href: '/app/leads',
        metadata: { jobId },
      });
    }
  }

  private parseCsvRow(row: string): string[] {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const char of row) {
      if (char === '"') {
        inQuotes = !inQuotes;
        continue;
      }
      if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
        continue;
      }
      current += char;
    }
    values.push(current.trim());
    return values;
  }

  private normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('33') && digits.length === 11) return '+' + digits;
    if (digits.startsWith('0') && digits.length === 10) return '+33' + digits.slice(1);
    return phone.startsWith('+') ? phone : '+' + digits;
  }
}
