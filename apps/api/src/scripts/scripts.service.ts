import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { CreateScriptDto, UpdateScriptDto } from './dto/scripts.dto.js';

const prisma = new PrismaClient();

function canManage(role: string) {
  return role === 'TENANT_ADMIN' || role === 'SUPERVISOR' || role === 'PLATFORM_SUPER_ADMIN';
}

function toDto(row: {
  id: string;
  organizationId: string | null;
  name: string;
  description: string | null;
  category: string;
  version: string;
  versionNum: number;
  sections: unknown;
  bodyText: string | null;
  notes: string | null;
  attachments: unknown;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    name: row.name,
    description: row.description ?? '',
    category: row.category,
    version: row.version,
    versionNum: row.versionNum,
    sections: row.sections as unknown[],
    bodyText: row.bodyText ?? '',
    notes: row.notes ?? '',
    attachments: row.attachments as unknown[],
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class ScriptsService {
  private orgFilter(role: string, orgId: string | null) {
    if (role === 'PLATFORM_SUPER_ADMIN') return {};
    if (!orgId) throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    return { organizationId: orgId };
  }

  async list(role: string, orgId: string | null) {
    const rows = await prisma.script.findMany({
      where: this.orgFilter(role, orgId),
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map(toDto);
  }

  async getActive(role: string, orgId: string | null) {
    const where = {
      ...this.orgFilter(role, orgId),
      published: true,
    };
    const row = await prisma.script.findFirst({
      where,
      orderBy: { updatedAt: 'desc' },
    });
    if (!row) return null;
    return toDto(row);
  }

  async getById(role: string, orgId: string | null, id: string) {
    const row = await prisma.script.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Script not found' });
    if (role !== 'PLATFORM_SUPER_ADMIN' && row.organizationId !== orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (!canManage(role) && !row.published) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Script not published' });
    }
    return toDto(row);
  }

  async create(role: string, orgId: string | null, userId: string, dto: CreateScriptDto) {
    if (!canManage(role)) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    const targetOrg = role === 'PLATFORM_SUPER_ADMIN' ? orgId : orgId;
    if (!targetOrg && role !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const sections = dto.sections?.length
      ? dto.sections
      : dto.bodyText
        ? [{ id: 'main', title: 'Script', content: dto.bodyText }]
        : [];

    const row = await prisma.script.create({
      data: {
        organizationId: targetOrg,
        name: dto.name,
        description: dto.description ?? null,
        category: dto.category ?? 'General',
        sections: sections as object,
        bodyText: dto.bodyText ?? null,
        notes: dto.notes ?? null,
        attachments: (dto.attachments ?? []) as object,
        published: dto.published ?? false,
        createdBy: userId,
        version: '1.0',
        versionNum: 1,
      },
    });
    return toDto(row);
  }

  async update(role: string, orgId: string | null, id: string, dto: UpdateScriptDto) {
    if (!canManage(role)) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    const existing = await prisma.script.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Script not found' });
    if (role !== 'PLATFORM_SUPER_ADMIN' && existing.organizationId !== orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    const sections =
      dto.sections ??
      (dto.bodyText !== undefined
        ? [{ id: 'main', title: 'Script', content: dto.bodyText }]
        : undefined);

    const versionNum = existing.versionNum + 1;

    const row = await prisma.script.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(sections !== undefined ? { sections: sections as object } : {}),
        ...(dto.bodyText !== undefined ? { bodyText: dto.bodyText } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.attachments !== undefined ? { attachments: dto.attachments as object } : {}),
        ...(dto.published !== undefined ? { published: dto.published } : {}),
        versionNum,
        version: `${versionNum}.0`,
      },
    });
    return toDto(row);
  }

  async remove(role: string, orgId: string | null, id: string) {
    if (!canManage(role)) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    const existing = await prisma.script.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Script not found' });
    if (role !== 'PLATFORM_SUPER_ADMIN' && existing.organizationId !== orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    await prisma.script.delete({ where: { id } });
    return { success: true };
  }

  /** Option D: get or create agent personal copy */
  async getAgentCopy(agentId: string, orgId: string | null, scriptId: string, campaignId?: string | null) {
    if (!orgId) throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });

    const master = await prisma.script.findUnique({ where: { id: scriptId } });
    if (!master) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Script not found' });
    if (master.organizationId !== orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cross-tenant script access denied' });
    }

    let copy = await prisma.scriptAgentCopy.findFirst({
      where: {
        scriptId,
        agentId,
        campaignId: campaignId ?? null,
      },
    });

    if (!copy) {
      copy = await prisma.scriptAgentCopy.create({
        data: {
          scriptId,
          agentId,
          organizationId: orgId,
          campaignId: campaignId ?? null,
          bodyText: master.bodyText,
          sections: master.sections as object,
          notes: master.notes,
        },
      });
    }

    return {
      id: copy.id,
      scriptId: copy.scriptId,
      agentId: copy.agentId,
      campaignId: copy.campaignId,
      bodyText: copy.bodyText ?? master.bodyText ?? '',
      sections: (copy.sections as unknown[])?.length ? copy.sections : master.sections,
      notes: copy.notes ?? master.notes ?? '',
      masterName: master.name,
      isPersonalCopy: true,
    };
  }

  async updateAgentCopy(
    agentId: string,
    orgId: string | null,
    copyId: string,
    body: { bodyText?: string; sections?: unknown[]; notes?: string },
  ) {
    const copy = await prisma.scriptAgentCopy.findUnique({ where: { id: copyId } });
    if (!copy) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Copy not found' });
    if (copy.agentId !== agentId) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not your copy' });
    if (orgId && copy.organizationId !== orgId) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });

    const updated = await prisma.scriptAgentCopy.update({
      where: { id: copyId },
      data: {
        ...(body.bodyText !== undefined ? { bodyText: body.bodyText } : {}),
        ...(body.sections !== undefined ? { sections: body.sections as object } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      },
    });
    return updated;
  }

  async resetAgentCopy(copyId: string, role: string, orgId: string | null) {
    if (!canManage(role)) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    const copy = await prisma.scriptAgentCopy.findUnique({ where: { id: copyId } });
    if (!copy) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Copy not found' });
    if (role !== 'PLATFORM_SUPER_ADMIN' && copy.organizationId !== orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    const master = await prisma.script.findUnique({ where: { id: copy.scriptId } });
    if (!master) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Master script not found' });

    return prisma.scriptAgentCopy.update({
      where: { id: copyId },
      data: {
        bodyText: master.bodyText,
        sections: master.sections as object,
        notes: master.notes,
      },
    });
  }
}
