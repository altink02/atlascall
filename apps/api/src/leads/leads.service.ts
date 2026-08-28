import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaClient, Lead, Prisma } from '@prisma/client';
import { CreateLeadSchema, UpdateLeadSchema, LeadFilterSchema } from './dto/leads.dto';
import { CsvImportService } from './csv-import.service';

const prisma = new PrismaClient();

@Injectable()
export class LeadsService {
  constructor(private readonly csvImport: CsvImportService) {}

  async list(userId: string, userOrgId: string | null, userRole: string, filter: unknown) {
    const dto = LeadFilterSchema.parse(filter);
    const skip = (dto.page - 1) * dto.limit;
    const where: Prisma.LeadWhereInput = {
      deletedAt: null,
      organizationId: userRole === 'PLATFORM_SUPER_ADMIN' ? dto.campaignId : userOrgId,
    };
    if (dto.status) where.status = dto.status as any;
    if (dto.priority) where.priority = dto.priority as any;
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
    const phoneNormalized = this.normalizePhone(data.phone);
    const emailNormalized = data.email?.toLowerCase();

    const lead = await prisma.lead.create({
      data: {
        ...data,
        phoneNormalized,
        emailNormalized,
        organizationId: userRole === 'PLATFORM_SUPER_ADMIN' ? data.organizationId as any : (userOrgId as string),
        consentDate: data.consentDate ? new Date(data.consentDate) : undefined,
      },
    });

    await this.logAudit(userOrgId, userId, 'LEAD_CREATED', 'Lead', lead.id, { firstName: lead.firstName, lastName: lead.lastName });

    return lead;
  }

  async update(id: string, userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const existing = await this.get(id, userId, userOrgId, userRole);
    const data = UpdateLeadSchema.parse(dto);
    const phoneNormalized = data.phone ? this.normalizePhone(data.phone) : existing.phoneNormalized;
    const emailNormalized = data.email ? data.email.toLowerCase() : existing.emailNormalized;

    const lead = await prisma.lead.update({
      where: { id },
      data: {
        ...data,
        phoneNormalized,
        emailNormalized,
        consentDate: data.consentDate !== undefined ? (data.consentDate ? new Date(data.consentDate as string) : null) : undefined,
      },
    });

    await this.logAudit(userOrgId, userId, 'LEAD_UPDATED', 'Lead', id, { fields: Object.keys(data) });
    return lead;
  }

  async delete(id: string, userId: string, userOrgId: string | null, userRole: string) {
    await this.get(id, userId, userOrgId, userRole);
    await prisma.lead.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.logAudit(userOrgId, userId, 'LEAD_DELETED', 'Lead', id, {});
    return { success: true };
  }

  async getHistory(id: string, userId: string, userOrgId: string | null, userRole: string) {
    await this.get(id, userId, userOrgId, userRole);
    const [calls, callbacks, sales] = await Promise.all([
      prisma.call.findMany({ where: { leadId: id }, orderBy: { startedAt: 'desc' }, take: 20 }),
      prisma.callback.findMany({ where: { leadId: id }, orderBy: { scheduledAt: 'desc' } }),
      prisma.sale.findMany({ where: { leadId: id }, orderBy: { createdAt: 'desc' } }),
    ]);
    return { calls, callbacks, sales };
  }

  async addNote(id: string, userId: string, userOrgId: string | null, userRole: string, note: string) {
    await this.get(id, userId, userOrgId, userRole);
    const lead = await prisma.lead.update({
      where: { id },
      data: {
        notes: note,
        lastContactAt: new Date(),
      },
    });
    await this.logAudit(userOrgId, userId, 'LEAD_NOTE_ADDED', 'Lead', id, { noteLength: note.length });
    return lead;
  }

  async importCsv(userId: string, userOrgId: string, fileContent: string, columnMapping: Record<string, string>) {
    return this.csvImport.processImport(userOrgId, userId, fileContent, columnMapping);
  }

  async getImportStatus(jobId: string) {
    return this.csvImport.getJobStatus(jobId);
  }

  private normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('33') && digits.length === 11) return '+' + digits;
    if (digits.startsWith('0') && digits.length === 10) return '+33' + digits.slice(1);
    return phone.startsWith('+') ? phone : '+' + digits;
  }

  private async logAudit(orgId: string | null, userId: string, action: string, entityType: string, entityId: string, details: Record<string, unknown>) {
    try {
      await prisma.auditLog.create({
        data: { organizationId: orgId, userId, action, entityType, entityId, details: details as Prisma.JsonValue },
      });
    } catch { /* non-critical */ }
  }
}
