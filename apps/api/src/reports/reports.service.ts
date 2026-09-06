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
    if (to) {
      const end = new Date(to);
      // Inclusive end-of-day when only a date is provided
      if (to.length <= 10) end.setHours(23, 59, 59, 999);
      dateFilter.lte = end;
    }

    const callWhere = {
      ...orgFilter,
      ...(Object.keys(dateFilter).length ? { startedAt: dateFilter } : {}),
    };

    const callbackWhere = {
      ...orgFilter,
      ...(Object.keys(dateFilter).length ? { scheduledAt: dateFilter } : {}),
    };

    const auditDateFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

    const [calls, leads, campaigns, agents, callbacks, leadStatusRows, suppressionCount, dncBlocks] =
      await Promise.all([
        prisma.call.findMany({ where: callWhere }),
        prisma.lead.count({ where: { ...orgFilter, deletedAt: null } }),
        prisma.campaign.findMany({ where: orgFilter }),
        prisma.user.findMany({
          where: { ...orgFilter, role: 'AGENT' },
          select: { id: true, name: true },
        }),
        prisma.callback.findMany({
          where: callbackWhere,
          select: { status: true, scheduledAt: true, agentId: true },
        }),
        prisma.lead.groupBy({
          by: ['status'],
          where: { ...orgFilter, deletedAt: null },
          _count: true,
        }),
        prisma.suppressionEntry.count({ where: orgFilter }),
        prisma.auditLog.count({
          where: {
            ...orgFilter,
            action: 'CALL_BLOCKED_DNC',
            ...auditDateFilter,
          },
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
      const avgTalkSec = agentCalls.length > 0 ? Math.round(talkSec / agentCalls.length) : 0;
      return {
        agentId: agent.id,
        agentName: agent.name,
        calls: agentCalls.length,
        answered: agentAnswered,
        talkMinutes: Math.round(talkSec / 60),
        avgTalkSec,
        connectRate: agentCalls.length > 0 ? Math.round((agentAnswered / agentCalls.length) * 100) : 0,
      };
    });

    const campaignPerf = campaigns.map((c) => {
      const campCalls = calls.filter((call) => call.campaignId === c.id);
      return {
        id: c.id,
        name: c.name,
        state: c.state,
        leads: c.leadCount,
        calls: campCalls.length,
        connected: c.connectedCount,
        connectRate: c.leadCount > 0 ? Math.round((c.connectedCount / c.leadCount) * 100) : 0,
      };
    });

    const callbackByStatus = new Map<string, number>();
    for (const cb of callbacks) {
      callbackByStatus.set(cb.status, (callbackByStatus.get(cb.status) ?? 0) + 1);
    }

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
      dispositions: [...dispositionMap.entries()]
        .map(([disposition, count]) => ({ disposition, count }))
        .sort((a, b) => b.count - a.count),
      agentPerformance: agentPerf,
      campaignPerformance: campaignPerf,
      leadFunnel: leadStatusRows
        .map((row) => ({ status: row.status, count: row._count }))
        .sort((a, b) => b.count - a.count),
      callbacks: {
        total: callbacks.length,
        byStatus: [...callbackByStatus.entries()].map(([status, count]) => ({ status, count })),
        scheduled: callbackByStatus.get('scheduled') ?? 0,
        due: callbackByStatus.get('due') ?? 0,
        completed: callbackByStatus.get('completed') ?? 0,
        missed: callbackByStatus.get('missed') ?? 0,
        cancelled: callbackByStatus.get('cancelled') ?? 0,
      },
      compliance: {
        suppressionEntries: suppressionCount,
        dncBlockedCalls: dncBlocks,
      },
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
    if (to) {
      const end = new Date(to);
      if (to.length <= 10) end.setHours(23, 59, 59, 999);
      dateFilter.lte = end;
    }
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

  async exportAgentsCsv(userOrgId: string | null, userRole: string, from?: string, to?: string) {
    const data = await this.summary(userOrgId, userRole, from, to);
    const header = ['agentId', 'agentName', 'calls', 'answered', 'connectRatePct', 'talkMinutes', 'avgTalkSec'];
    const lines = [header.join(',')];
    for (const a of data.agentPerformance) {
      lines.push(
        [a.agentId, a.agentName, a.calls, a.answered, a.connectRate, a.talkMinutes, a.avgTalkSec]
          .map(csvEscape)
          .join(','),
      );
    }
    return lines.join('\n');
  }
}
