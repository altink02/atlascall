import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface ImportJob {
  id: string;
  organizationId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total: number;
  imported: number;
  duplicates: number;
  errors: string[];
  createdAt: string;
  completedAt?: string;
}

@Injectable()
export class CsvImportService {
  private jobs = new Map<string, ImportJob>();

  async processImport(organizationId: string, userId: string, csvContent: string, columnMapping: Record<string, string>) {
    const jobId = 'job_' + Date.now() + '_' + Math.random().toString(36).substring(2);
    const job: ImportJob = {
      id: jobId,
      organizationId,
      status: 'processing',
      total: 0,
      imported: 0,
      duplicates: 0,
      errors: [],
      createdAt: new Date().toISOString(),
    };
    this.jobs.set(jobId, job);

    // Process async
    this.runImport(jobId, organizationId, userId, csvContent, columnMapping);

    return { jobId, status: 'processing' };
  }

  private async runImport(jobId: string, organizationId: string, userId: string, csvContent: string, columnMapping: Record<string, string>) {
    try {
      const lines = csvContent.trim().split('\n');
      if (lines.length < 2) {
        this.updateJob(jobId, { status: 'failed', errors: ['CSV must have at least a header and one data row'] });
        return;
      }

      const headerLine = lines[0];
      if (!headerLine) {
        this.updateJob(jobId, { status: 'failed', errors: ['CSV header row is missing'] });
        return;
      }

      const headers = headerLine.split(',').map(h => h.trim().replace(/"/g, ''));
      const rows = lines.slice(1);

      const job = this.jobs.get(jobId)!;
      job.total = rows.length;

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
        headers.forEach((h, idx) => { row[h] = values[idx] || ''; });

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

        // Check duplicates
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

        // Update job progress every 10 rows
        if (i % 10 === 0) {
          this.updateJob(jobId, { imported, duplicates, errors: errors.slice(-10) });
        }
      }

      this.updateJob(jobId, {
        status: 'completed',
        imported,
        duplicates,
        errors: errors.slice(0, 50),
        completedAt: new Date().toISOString(),
      });

    } catch (err) {
      this.updateJob(jobId, { status: 'failed', errors: [(err as Error).message] });
    }
  }

  getJobStatus(jobId: string, organizationId: string | null, userRole: string): ImportJob | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && job.organizationId !== organizationId) {
      return null;
    }
    return job;
  }

  private updateJob(jobId: string, updates: Partial<ImportJob>) {
    const job = this.jobs.get(jobId);
    if (job) Object.assign(job, updates);
  }

  private parseCsvRow(row: string): string[] {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const char of row) {
      if (char === '"') { inQuotes = !inQuotes; continue; }
      if (char === ',' && !inQuotes) { values.push(current.trim()); current = ''; continue; }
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
