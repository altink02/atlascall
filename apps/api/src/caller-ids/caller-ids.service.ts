import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import {
  CreateCallerIdSchema,
  ListCallerIdsSchema,
  UpdateCallerIdSchema,
} from './dto/caller-ids.dto.js';

const prisma = new PrismaClient();

@Injectable()
export class CallerIdsService {
  private resolveOrganizationId(
    userRole: string,
    userOrgId: string | null,
    requestedOrgId?: string,
  ): string {
    if (userRole === 'PLATFORM_SUPER_ADMIN') {
      const organizationId = requestedOrgId ?? userOrgId;
      if (!organizationId) {
        throw new BadRequestException({
          code: 'NO_ORG',
          message: 'organizationId is required',
        });
      }
      return organizationId;
    }
    if (!userOrgId) {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }
    if (requestedOrgId && requestedOrgId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cross-tenant access denied' });
    }
    return userOrgId;
  }

  private async getOwned(id: string, userRole: string, userOrgId: string | null) {
    const row = await prisma.callerId.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Caller ID not found' });
    }
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && row.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return row;
  }

  async list(userRole: string, userOrgId: string | null, query: unknown) {
    const dto = ListCallerIdsSchema.parse(query);
    // Platform admin with no org context: list all CLIs (dialer / numbers pages).
    if (userRole === 'PLATFORM_SUPER_ADMIN' && !dto.orgId && !userOrgId) {
      const items = await prisma.callerId.findMany({
        orderBy: [{ isDefault: 'desc' }, { label: 'asc' }, { e164: 'asc' }],
        take: 500,
      });
      return {
        items: items.map((row) => ({
          ...row,
          usedByCount: 0,
          usedByPreview: [] as string[],
        })),
      };
    }
    const organizationId = this.resolveOrganizationId(userRole, userOrgId, dto.orgId);
    const items = await prisma.callerId.findMany({
      where: { organizationId },
      orderBy: [{ isDefault: 'desc' }, { label: 'asc' }, { e164: 'asc' }],
    });

    let usedByMap = new Map<string, { count: number; names: string[] }>();
    try {
      const assignments = await prisma.userTelephonyAssignment.findMany({
        where: {
          organizationId,
          callerIdId: { in: items.map((i) => i.id).filter(Boolean) },
        },
        select: {
          callerIdId: true,
          user: { select: { name: true, email: true } },
        },
      });
      usedByMap = new Map();
      for (const a of assignments) {
        if (!a.callerIdId) continue;
        const label = a.user.name?.trim() || a.user.email;
        const prev = usedByMap.get(a.callerIdId) ?? { count: 0, names: [] };
        prev.count += 1;
        if (prev.names.length < 3) prev.names.push(label);
        usedByMap.set(a.callerIdId, prev);
      }
    } catch {
      // Assignment table may be absent during rolling migrate.
    }

    return {
      items: items.map((row) => {
        const used = usedByMap.get(row.id);
        return {
          ...row,
          usedByCount: used?.count ?? 0,
          usedByPreview: used?.names ?? [],
        };
      }),
    };
  }

  async create(userRole: string, userOrgId: string | null, body: unknown) {
    const dto = CreateCallerIdSchema.parse(body);
    const organizationId = this.resolveOrganizationId(
      userRole,
      userOrgId,
      dto.organizationId,
    );
    try {
      return await prisma.$transaction(async (tx) => {
        if (dto.isDefault) {
          await tx.callerId.updateMany({
            where: { organizationId, isDefault: true },
            data: { isDefault: false },
          });
        }
        return tx.callerId.create({
          data: {
            organizationId,
            integrationId: dto.integrationId ?? null,
            e164: dto.e164,
            label: dto.label || null,
            enabled: dto.enabled,
            isDefault: dto.enabled && dto.isDefault,
          },
        });
      });
    } catch (error: unknown) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException({
          code: 'DUPLICATE',
          message: 'Caller ID already exists for this organization',
        });
      }
      throw error;
    }
  }

  async update(id: string, userRole: string, userOrgId: string | null, body: unknown) {
    const existing = await this.getOwned(id, userRole, userOrgId);
    const dto = UpdateCallerIdSchema.parse(body);
    if (dto.isDefault && (dto.enabled === false || (dto.enabled === undefined && !existing.enabled))) {
      throw new BadRequestException({
        code: 'INVALID_DEFAULT',
        message: 'A disabled caller ID cannot be the default',
      });
    }
    try {
      return await prisma.$transaction(async (tx) => {
        if (dto.isDefault) {
          await tx.callerId.updateMany({
            where: { organizationId: existing.organizationId, isDefault: true },
            data: { isDefault: false },
          });
        }
        return tx.callerId.update({
          where: { id },
          data: {
            ...(dto.integrationId !== undefined ? { integrationId: dto.integrationId } : {}),
            ...(dto.e164 !== undefined ? { e164: dto.e164 } : {}),
            ...(dto.label !== undefined ? { label: dto.label || null } : {}),
            ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
            ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
            ...(dto.enabled === false ? { isDefault: false } : {}),
          },
        });
      });
    } catch (error: unknown) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException({
          code: 'DUPLICATE',
          message: 'Caller ID already exists for this organization',
        });
      }
      throw error;
    }
  }

  async delete(id: string, userRole: string, userOrgId: string | null) {
    await this.getOwned(id, userRole, userOrgId);
    await prisma.callerId.delete({ where: { id } });
    return { deleted: true, id };
  }

  async setDefault(id: string, userRole: string, userOrgId: string | null) {
    const existing = await this.getOwned(id, userRole, userOrgId);
    if (!existing.enabled) {
      throw new BadRequestException({
        code: 'CALLER_ID_DISABLED',
        message: 'Enable the caller ID before making it default',
      });
    }
    return prisma.$transaction(async (tx) => {
      await tx.callerId.updateMany({
        where: { organizationId: existing.organizationId, isDefault: true },
        data: { isDefault: false },
      });
      return tx.callerId.update({ where: { id }, data: { isDefault: true } });
    });
  }
}
