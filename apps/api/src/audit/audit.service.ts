import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function csvEscape(value: unknown): string {
  const s = value == null ? '' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

@Injectable()
export class AuditService {
  async listForPlatform(limit = 100) {
    return prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 500),
    });
  }

  async listForTenant(userOrgId: string | null, userRole: string, limit = 100) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }
    const orgUsers = userOrgId
      ? await prisma.user.findMany({
          where: { organizationId: userOrgId },
          select: { id: true },
        })
      : [];
    const userIds = orgUsers.map((u) => u.id);
    if (userIds.length === 0) return [];

    return prisma.auditLog.findMany({
      where: { userId: { in: userIds } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
    });
  }

  async exportCsv(input: {
    role: string;
    orgId?: string | null;
    limit?: number;
  }): Promise<string> {
    const take = Math.min(Math.max(input.limit ?? 2000, 1), 5000);
    const rows =
      input.role === 'PLATFORM_SUPER_ADMIN'
        ? await prisma.auditLog.findMany({
            orderBy: { createdAt: 'desc' },
            take,
          })
        : await this.listForTenant(input.orgId ?? null, input.role, Math.min(take, 2000));

    const header = [
      'id',
      'createdAt',
      'userEmail',
      'organizationId',
      'action',
      'entityType',
      'entityId',
      'details',
    ];
    const lines = [header.join(',')];
    for (const row of rows) {
      lines.push(
        [
          csvEscape(row.id),
          csvEscape(row.createdAt.toISOString()),
          csvEscape(row.userEmail),
          csvEscape(row.organizationId ?? ''),
          csvEscape(row.action),
          csvEscape(row.entityType),
          csvEscape(row.entityId),
          csvEscape(JSON.stringify(row.details ?? {})),
        ].join(','),
      );
    }
    return lines.join('\n') + '\n';
  }
}
