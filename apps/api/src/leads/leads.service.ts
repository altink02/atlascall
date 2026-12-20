import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BulkLeadActionSchema,
  CreateLeadSchema,
  UpdateLeadSchema,
  LeadFilterSchema,
} from './dto/leads.dto.js';
import { CsvImportService } from './csv-import.service.js';
import { prisma } from '../common/prisma.js';
import { zodErrorMessage } from '../common/zod-validation.js';

@Injectable()
export class LeadsService {
  constructor(private readonly csvImport: CsvImportService) {}

  async list(userId: string, userOrgId: string | null, userRole: string, filter: unknown) {
    const dto = LeadFilterSchema.parse(filter);
    const skip = (dto.page - 1) * dto.limit;
    const where: Prisma.LeadWhereInput = { deletedAt: null };
    if (userRole !== 'PLATFORM_SUPER_ADMIN') {
      if (!userOrgId) {
        throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
      }
      where.organizationId = userOrgId;
    }
    if (dto.status) where.status = dto.status as Prisma.EnumLeadStatusFilter;
    if (dto.priority) where.priority = dto.priority as Prisma.EnumLeadPriorityFilter;
    if (dto.search) {
      where.OR = [
        { firstName: { contains: dto.search, mode: 'insensitive' } },
        { lastName: { contains: dto.search, mode: 'insensitive' } },
        { company: { contains: dto.search, mode: 'insensitive' } },
        { phone: { contains: dto.search, mode: 'insensitive' } },
        { email: { contains: dto.search, mode: 'insensitive' } },
      ];
    }

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({ where, skip, take: dto.limit, orderBy: { createdAt: 'desc' } }),
      prisma.lead.count({ where }),
    ]);

    return { leads, total, page: dto.page, limit: dto.limit, pages: Math.ceil(total / dto.limit) };
  }

  async exportCsv(userId: string, userOrgId: string | null, userRole: string, filter: unknown) {
    const dto = LeadFilterSchema.parse(filter);
    const where: Prisma.LeadWhereInput = { deletedAt: null };
    if (userRole !== 'PLATFORM_SUPER_ADMIN') {
      if (!userOrgId) {
        throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
      }
      where.organizationId = userOrgId;
    }
    if (dto.status) where.status = dto.status as Prisma.EnumLeadStatusFilter;
    if (dto.priority) where.priority = dto.priority as Prisma.EnumLeadPriorityFilter;
    if (dto.search) {
      where.OR = [
        { firstName: { contains: dto.search, mode: 'insensitive' } },
        { lastName: { contains: dto.search, mode: 'insensitive' } },
        { company: { contains: dto.search, mode: 'insensitive' } },
        { phone: { contains: dto.search, mode: 'insensitive' } },
        { email: { contains: dto.search, mode: 'insensitive' } },
      ];
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10000,
    });

    const esc = (v: string | number | null | undefined) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = [
      'id',
      'firstName',
      'lastName',
      'company',
      'phone',
      'email',
      'status',
      'priority',
      'attempts',
      'source',
      'createdAt',
    ];
    const lines = [header.join(',')];
    for (const l of leads) {
      lines.push(
        [
          l.id,
          l.firstName,
          l.lastName,
          l.company,
          l.phone,
          l.email,
          l.status,
          l.priority,
          l.attemptCount,
          l.source,
          l.createdAt.toISOString(),
        ]
          .map(esc)
          .join(','),
      );
    }
    return lines.join('\n');
  }

  async get(id: string, userId: string, userOrgId: string | null, userRole: string) {
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead || lead.deletedAt) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Lead not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && lead.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return lead;
  }

  async create(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = CreateLeadSchema.parse(dto);
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }
    const organizationId = userOrgId as string;
    const phoneNormalized = this.normalizePhone(data.phone);

    const lead = await prisma.lead.create({
      data: {
        organizationId,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        phoneNormalized,
        country: data.country,
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.secondaryPhone !== undefined ? { secondaryPhone: data.secondaryPhone } : {}),
        ...(data.email !== undefined ? { email: data.email, emailNormalized: data.email.toLowerCase() } : {}),
        ...(data.region !== undefined ? { region: data.region } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.source !== undefined ? { source: data.source } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.consentStatus !== undefined ? { consentStatus: data.consentStatus } : {}),
        ...(data.consentSource !== undefined ? { consentSource: data.consentSource } : {}),
        ...(data.consentDate !== undefined ? { consentDate: new Date(data.consentDate) } : {}),
        ...(data.consentProof !== undefined ? { consentProof: data.consentProof } : {}),
        ...(data.tags !== undefined ? { tags: data.tags } : {}),
        ...(data.customFields !== undefined ? { customFields: data.customFields as Prisma.InputJsonValue } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
    });

    await this.logAudit(userId, 'LEAD_CREATED', 'Lead', lead.id, { firstName: lead.firstName, lastName: lead.lastName });

    return lead;
  }

  async update(id: string, userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const existing = await this.get(id, userId, userOrgId, userRole);
    const data = UpdateLeadSchema.parse(dto);
    const phoneNormalized = data.phone ? this.normalizePhone(data.phone) : existing.phoneNormalized;
    const emailNormalized = data.email !== undefined
      ? (data.email ? data.email.toLowerCase() : null)
      : existing.emailNormalized;

    const lead = await prisma.lead.update({
      where: { id },
      data: {
        phoneNormalized,
        emailNormalized,
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.secondaryPhone !== undefined ? { secondaryPhone: data.secondaryPhone } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.country !== undefined ? { country: data.country } : {}),
        ...(data.region !== undefined ? { region: data.region } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.source !== undefined ? { source: data.source } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.consentStatus !== undefined ? { consentStatus: data.consentStatus } : {}),
        ...(data.consentSource !== undefined ? { consentSource: data.consentSource } : {}),
        ...(data.consentDate !== undefined ? { consentDate: data.consentDate ? new Date(data.consentDate) : null } : {}),
        ...(data.consentProof !== undefined ? { consentProof: data.consentProof } : {}),
        ...(data.tags !== undefined ? { tags: data.tags } : {}),
        ...(data.customFields !== undefined ? { customFields: data.customFields as Prisma.InputJsonValue } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
    });

    await this.logAudit(userId, 'LEAD_UPDATED', 'Lead', id, { fields: Object.keys(data) });
    return lead;
  }

  async delete(id: string, userId: string, userOrgId: string | null, userRole: string) {
    await this.get(id, userId, userOrgId, userRole);
    await prisma.lead.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.logAudit(userId, 'LEAD_DELETED', 'Lead', id, {});
    return { success: true };
  }

  async getHistory(id: string, userId: string, userOrgId: string | null, userRole: string) {
    await this.get(id, userId, userOrgId, userRole);
    const [calls, callbacks, sales, notes] = await Promise.all([
      prisma.call.findMany({ where: { leadId: id }, orderBy: { startedAt: 'desc' }, take: 20 }),
      prisma.callback.findMany({ where: { leadId: id }, orderBy: { scheduledAt: 'desc' } }),
      prisma.sale.findMany({ where: { leadId: id }, orderBy: { createdAt: 'desc' } }),
      prisma.leadNote.findMany({ where: { leadId: id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return { calls, callbacks, sales, notes };
  }

  async addNote(id: string, userId: string, userOrgId: string | null, userRole: string, note: string) {
    await this.get(id, userId, userOrgId, userRole);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await prisma.leadNote.create({
      data: {
        leadId: id,
        authorId: userId,
        authorName: user?.name ?? 'Agent',
        body: note,
      },
    });
    const lead = await prisma.lead.update({
      where: { id },
      data: {
        notes: note,
        lastContactAt: new Date(),
      },
    });
    await this.logAudit(userId, 'LEAD_NOTE_ADDED', 'Lead', id, { noteLength: note.length });
    return lead;
  }

  async listImportJobs(userOrgId: string | null, userRole: string) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }
    const where = userRole === 'PLATFORM_SUPER_ADMIN' ? {} : { organizationId: userOrgId! };
    return prisma.leadImportJob.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async bulkAction(userId: string, userOrgId: string | null, userRole: string, body: unknown) {
    if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    // Unsupported actions used to report `{ affected: n }` without changing
    // anything; validate up front so the API never claims a no-op succeeded.
    const parsed = BulkLeadActionSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: zodErrorMessage(parsed.error),
      });
    }
    const { action, leadIds, tags } = parsed.data;

    // Only the caller's own leads are considered, so ids from another tenant are
    // silently ignored rather than acted on.
    const leads = await prisma.lead.findMany({
      where: { id: { in: leadIds }, organizationId: userOrgId, deletedAt: null },
    });
    if (leads.length === 0) throw new NotFoundException({ code: 'NOT_FOUND', message: 'No leads found' });

    if (action === 'delete') {
      await prisma.lead.updateMany({
        where: { id: { in: leads.map((lead) => lead.id) }, organizationId: userOrgId },
        data: { deletedAt: new Date() },
      });
      await this.logAudit(userId, 'LEAD_BULK_DELETED', 'Lead', leads.map((l) => l.id).join(','), {
        count: leads.length,
      });
    } else {
      for (const lead of leads) {
        const merged = [...new Set([...lead.tags, ...(tags ?? [])])];
        await prisma.lead.update({ where: { id: lead.id }, data: { tags: merged } });
      }
      await this.logAudit(userId, 'LEAD_BULK_TAGGED', 'Lead', leads.map((l) => l.id).join(','), {
        count: leads.length,
        tags,
      });
    }

    return { affected: leads.length, action };
  }

  async importCsv(userId: string, userOrgId: string, fileContent: string, columnMapping: Record<string, string>) {
    return this.csvImport.processImport(userOrgId, userId, fileContent, columnMapping);
  }

  async validateImport(userOrgId: string | null, userRole: string, fileContent: string, columnMapping: Record<string, string>) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }
    if (!userOrgId) {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required for import validate' });
    }
    return this.csvImport.validateImport(userOrgId, fileContent, columnMapping);
  }

  async getImportStatus(jobId: string, userId: string, userOrgId: string | null, userRole: string) {
    const job = await this.csvImport.getJobStatus(jobId, userOrgId, userRole);
    if (!job) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Import job not found' });
    return job;
  }

  private normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('33') && digits.length === 11) return '+' + digits;
    if (digits.startsWith('0') && digits.length === 10) return '+33' + digits.slice(1);
    return phone.startsWith('+') ? phone : '+' + digits;
  }

  private async logAudit(userId: string, action: string, entityType: string, entityId: string, details: Record<string, unknown>) {
    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (!user) return;
      await prisma.auditLog.create({
        data: {
          userId,
          userEmail: user.email,
          action,
          entityType,
          entityId,
          details: details as Prisma.InputJsonValue,
        },
      });
    } catch { /* non-critical */ }
  }
}
