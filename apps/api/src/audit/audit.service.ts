import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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
}
