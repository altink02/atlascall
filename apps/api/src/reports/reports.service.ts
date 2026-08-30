import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class ReportsService {
  async summary(userOrgId: string | null, userRole: string, from?: string, to?: string) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const orgFilter = userRole === 'PLATFORM_SUPER_ADMIN' ? {} : { organizationId: userOrgId! };
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);

    const callWhere = {
      ...orgFilter,
      ...(Object.keys(dateFilter).length ? { startedAt: dateFilter } : {}),
    };

    const [calls, leads, campaigns, agents] = await Promise.all([
      prisma.call.findMany({ where: callWhere }),
      prisma.lead.count({ where: { ...orgFilter, deletedAt: null } }),
      prisma.campaign.findMany({ where: orgFilter }),
      prisma.user.findMany({
        where: { ...orgFilter, role: 'AGENT' },
        select: { id: true, name: true },
      }),
    ]);

    const totalCalls = calls.length;
    const answered = calls.filter((c) => c.status === 'answered' || c.status === 'completed').length;
    const totalTalkSec = calls.reduce((s, c) => s + c.durationSec, 0);
    const connectRate = totalCalls > 0 ? Math.round((answered / totalCalls) * 100) : 0;

    const dispositionMap = new Map<string, number>();
    for (const c of calls) {
      const d = c.disposition ?? 'none';
      dispositionMap.set(d, (dispositionMap.get(d) ?? 0) + 1);
    }

    const agentPerf = agents.map((agent) => {
      const agentCalls = calls.filter((c) => c.agentId === agent.id);
      const agentAnswered = agentCalls.filter((c) => c.status === 'answered' || c.status === 'completed').length;
      const talkSec = agentCalls.reduce((s, c) => s + c.durationSec, 0);
      return {
        agentId: agent.id,
        agentName: agent.name,
        calls: agentCalls.length,
        answered: agentAnswered,
        talkMinutes: Math.round(talkSec / 60),
        connectRate: agentCalls.length > 0 ? Math.round((agentAnswered / agentCalls.length) * 100) : 0,
      };
    });

    const campaignPerf = campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      state: c.state,
      leads: c.leadCount,
      connected: c.connectedCount,
      connectRate: c.leadCount > 0 ? Math.round((c.connectedCount / c.leadCount) * 100) : 0,
    }));

    return {
      overview: {
        totalCalls,
        answered,
        connectRate,
        totalTalkMinutes: Math.round(totalTalkSec / 60),
        totalLeads: leads,
        activeCampaigns: campaigns.filter((c) => c.state === 'running').length,
      },
      dispositions: [...dispositionMap.entries()].map(([disposition, count]) => ({ disposition, count })),
      agentPerformance: agentPerf,
      campaignPerformance: campaignPerf,
    };
  }
}
