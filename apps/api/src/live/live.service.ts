import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class LiveService {
  async wallboard(userOrgId: string | null, userRole: string) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const orgFilter = userRole === 'PLATFORM_SUPER_ADMIN' ? {} : { organizationId: userOrgId! };

    const [agents, activeCalls, campaigns] = await Promise.all([
      prisma.agentPresence.findMany({
        where: orgFilter,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.call.findMany({
        where: {
          ...orgFilter,
          status: { in: ['initiated', 'ringing', 'answered'] },
        },
        include: {
          lead: { select: { firstName: true, lastName: true, phone: true } },
        },
        orderBy: { startedAt: 'desc' },
        take: 50,
      }),
      prisma.campaign.findMany({
        where: { ...orgFilter, state: 'running' },
        select: { id: true, name: true, leadCount: true, connectedCount: true },
      }),
    ]);

    const agentIds = agents.map((a) => a.userId);
    const users = agentIds.length
      ? await prisma.user.findMany({
          where: { id: { in: agentIds } },
          select: { id: true, name: true, role: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const hopperCounts = await Promise.all(
      campaigns.map(async (c) => ({
        campaignId: c.id,
        waiting: await prisma.dialerHopperEntry.count({
          where: { campaignId: c.id, lockedByAgent: null },
        }),
      })),
    );
    const hopperMap = new Map(hopperCounts.map((h) => [h.campaignId, h.waiting]));

    return {
      agents: agents.map((a) => ({
        userId: a.userId,
        name: userMap.get(a.userId)?.name ?? 'Unknown',
        role: userMap.get(a.userId)?.role ?? 'AGENT',
        status: a.status,
        pauseReason: a.pauseReason,
        campaignId: a.campaignId,
        currentCallId: a.currentCallId,
        updatedAt: a.updatedAt.toISOString(),
      })),
      activeCalls: activeCalls.map((c) => ({
        id: c.id,
        leadName: c.lead ? `${c.lead.firstName} ${c.lead.lastName}` : '',
        phone: c.lead?.phone ?? c.toNumber,
        agentId: c.agentId,
        status: c.status,
        startedAt: c.startedAt.toISOString(),
        campaignId: c.campaignId,
      })),
      campaigns: campaigns.map((c) => ({
        ...c,
        queueWaiting: hopperMap.get(c.id) ?? 0,
      })),
      stats: {
        agentsReady: agents.filter((a) => a.status === 'ready').length,
        agentsOnCall: agents.filter((a) => a.status === 'on_call').length,
        agentsPaused: agents.filter((a) => a.status === 'paused').length,
        activeCalls: activeCalls.length,
      },
    };
  }
}
