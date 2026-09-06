import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? '' : String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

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
    const revenueCents = calls.reduce((s, c) => s + (c.customerChargeCents ?? 0), 0);
    const providerCostCents = calls.reduce((s, c) => s + (c.providerCostCents ?? 0), 0);
    const marginCents = revenueCents - providerCostCents;
    const chargedCalls = calls.filter((c) => (c.customerChargeCents ?? 0) > 0 || (c.providerCostCents ?? 0) > 0).length;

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
        revenueCents,
        providerCostCents,
        marginCents,
        marginPct: revenueCents > 0 ? Math.round((marginCents / revenueCents) * 1000) / 10 : 0,
        chargedCalls,
      },
      dispositions: [...dispositionMap.entries()].map(([disposition, count]) => ({ disposition, count })),
      agentPerformance: agentPerf,
      campaignPerformance: campaignPerf,
      margin: {
        sellCents: revenueCents,
        buyCents: providerCostCents,
        marginCents,
        marginPct: revenueCents > 0 ? Math.round((marginCents / revenueCents) * 1000) / 10 : 0,
        chargedCalls,
        byCampaign: campaigns.map((camp) => {
          const campCalls = calls.filter((c) => c.campaignId === camp.id);
          const sell = campCalls.reduce((s, c) => s + (c.customerChargeCents ?? 0), 0);
          const buy = campCalls.reduce((s, c) => s + (c.providerCostCents ?? 0), 0);
          return {
            campaignId: camp.id,
            campaignName: camp.name,
            calls: campCalls.length,
            sellCents: sell,
            buyCents: buy,
            marginCents: sell - buy,
          };
        }),
      },
    };
  }

  async exportCallsCsv(userOrgId: string | null, userRole: string, from?: string, to?: string) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }
    const orgFilter = userRole === 'PLATFORM_SUPER_ADMIN' ? {} : { organizationId: userOrgId! };
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);
    const calls = await prisma.call.findMany({
      where: {
        ...orgFilter,
        ...(Object.keys(dateFilter).length ? { startedAt: dateFilter } : {}),
      },
      orderBy: { startedAt: 'desc' },
      take: 5000,
    });

    const header = [
      'id',
      'organizationId',
      'direction',
      'status',
      'fromNumber',
      'toNumber',
      'durationSec',
      'billableDurationSec',
      'customerChargeCents',
      'providerCostCents',
      'disposition',
      'provider',
      'startedAt',
      'endedAt',
    ];
    const lines = [header.join(',')];
    for (const c of calls) {
      lines.push(
        [
          c.id,
          c.organizationId,
          c.direction,
          c.status,
          c.fromNumber,
          c.toNumber,
          c.durationSec,
          c.billableDurationSec,
          c.customerChargeCents,
          c.providerCostCents,
          c.disposition,
          c.provider,
          c.startedAt?.toISOString(),
          c.endedAt?.toISOString(),
        ]
          .map(csvEscape)
          .join(','),
      );
    }
    return lines.join('\n');
  }
}
