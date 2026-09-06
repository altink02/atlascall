import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaClient, Prisma, CampaignState } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  CampaignFilterSchema,
  CreateCampaignSchema,
  UpdateCampaignSchema,
  CampaignStateActionSchema,
} from './dto/campaigns.dto.js';
import { assertTenantAccess } from '../common/org-scope.js';
import { isWorkingDay, withinCallingHours } from './campaign-rules.js';

const prisma = new PrismaClient();

const STATE_TRANSITIONS: Record<string, CampaignState[]> = {
  draft: ['testing', 'ready'],
  testing: ['ready', 'draft'],
  ready: ['running', 'draft'],
  running: ['paused', 'stopped'],
  paused: ['running', 'stopped'],
  stopped: ['ready', 'archived'],
  completed: ['archived'],
  archived: [],
};

@Injectable()
export class CampaignsService {
  constructor(private readonly notifications: NotificationsService) {}

  private orgWhere(userRole: string, userOrgId: string | null): Prisma.CampaignWhereInput {
    if (userRole === 'PLATFORM_SUPER_ADMIN') return {};
    if (!userOrgId) throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    return { organizationId: userOrgId };
  }

  private toDto(row: {
    id: string;
    organizationId: string;
    name: string;
    description: string | null;
    scriptId: string | null;
    integrationId: string | null;
    callerIdId: string | null;
    dialMode: string;
    state: CampaignState;
    phoneNumberId: string | null;
    maxAttempts: number;
    retryDelayMin: number;
    concurrency: number;
    callingHoursStart: string;
    callingHoursEnd: string;
    workingDays: string[];
    startDate: Date | null;
    endDate: Date | null;
    leadCount: number;
    connectedCount: number;
    createdAt: Date;
    updatedAt: Date;
    agents?: { agentId: string }[];
  }, phoneE164?: string | null) {
    return {
      id: row.id,
      organizationId: row.organizationId,
      name: row.name,
      description: row.description ?? '',
      scriptId: row.scriptId,
      integrationId: row.integrationId,
      callerIdId: row.callerIdId,
      dialMode: row.dialMode,
      state: row.state,
      phoneNumberId: row.phoneNumberId,
      dialerNumber: phoneE164 ?? '',
      maxAttempts: row.maxAttempts,
      retryDelayMin: row.retryDelayMin,
      concurrency: row.concurrency,
      callingHoursStart: row.callingHoursStart,
      callingHoursEnd: row.callingHoursEnd,
      workingDays: row.workingDays,
      startDate: row.startDate?.toISOString() ?? null,
      endDate: row.endDate?.toISOString() ?? null,
      leads: row.leadCount,
      answered: row.connectedCount,
      agentIds: row.agents?.map((a) => a.agentId) ?? [],
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** Agents/supervisors only see campaigns they are assigned to. */
  private assignmentScope(
    userRole: string,
    userId: string | null | undefined,
  ): Prisma.CampaignWhereInput {
    if (userRole === 'PLATFORM_SUPER_ADMIN' || userRole === 'TENANT_ADMIN') return {};
    if (!userId) {
      throw new ForbiddenException({ code: 'NO_USER', message: 'User identity required' });
    }
    return { agents: { some: { agentId: userId } } };
  }

  async list(
    userOrgId: string | null,
    userRole: string,
    filter: unknown,
    userId?: string | null,
  ) {
    const dto = CampaignFilterSchema.parse(filter);
    const where: Prisma.CampaignWhereInput = {
      ...this.orgWhere(userRole, userOrgId),
      ...this.assignmentScope(userRole, userId),
    };
    if (dto.state) where.state = dto.state as CampaignState;

    const skip = (dto.page - 1) * dto.limit;
    const [rows, total] = await Promise.all([
      prisma.campaign.findMany({
        where,
        skip,
        take: dto.limit,
        orderBy: { updatedAt: 'desc' },
        include: { agents: { select: { agentId: true } } },
      }),
      prisma.campaign.count({ where }),
    ]);

    const phoneIds = rows.map((r) => r.phoneNumberId).filter(Boolean) as string[];
    const phones = phoneIds.length
      ? await prisma.didNumber.findMany({ where: { id: { in: phoneIds } }, select: { id: true, e164: true } })
      : [];
    const phoneMap = new Map(phones.map((p) => [p.id, p.e164]));

    return {
      campaigns: rows.map((r) => this.toDto(r, r.phoneNumberId ? phoneMap.get(r.phoneNumberId) : null)),
      total,
      page: dto.page,
      limit: dto.limit,
    };
  }

  async get(id: string, userOrgId: string | null, userRole: string, userId?: string | null) {
    const row = await prisma.campaign.findUnique({
      where: { id },
      include: { agents: { select: { agentId: true } } },
    });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && row.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (userRole === 'AGENT' || userRole === 'SUPERVISOR') {
      const assigned = row.agents.some((a) => a.agentId === userId);
      if (!assigned) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not assigned to this campaign' });
      }
    }

    let phoneE164: string | null = null;
    if (row.phoneNumberId) {
      const did = await prisma.didNumber.findUnique({ where: { id: row.phoneNumberId } });
      phoneE164 = did?.e164 ?? null;
    }

    return this.toDto(row, phoneE164);
  }

  async create(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = CreateCampaignSchema.parse(dto);
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    if (userOrgId) {
      const { EntitlementService } = await import('../billing/entitlement.service.js');
      const entitlements = new EntitlementService();
      await entitlements.assertCanCreateCampaign(userOrgId);
    }

    const campaign = await prisma.campaign.create({
      data: {
        organizationId: userOrgId as string,
        name: data.name,
        description: data.description ?? null,
        scriptId: data.scriptId ?? null,
        integrationId: data.integrationId ?? null,
        callerIdId: data.callerIdId ?? null,
        dialMode: data.dialMode,
        phoneNumberId: data.phoneNumberId ?? null,
        maxAttempts: data.maxAttempts,
        retryDelayMin: data.retryDelayMin,
        concurrency: data.concurrency,
        callingHoursStart: data.callingHoursStart,
        callingHoursEnd: data.callingHoursEnd,
        workingDays: data.workingDays,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        leadCount: data.leadIds?.length ?? 0,
      },
    });

    if (data.agentIds?.length) {
      await prisma.campaignAgent.createMany({
        data: data.agentIds.map((agentId) => ({ campaignId: campaign.id, agentId })),
        skipDuplicates: true,
      });
    }

    if (data.leadIds?.length) {
      await prisma.dialerHopperEntry.createMany({
        data: data.leadIds.map((leadId, i) => ({
          organizationId: userOrgId as string,
          campaignId: campaign.id,
          leadId,
          priority: i,
        })),
        skipDuplicates: true,
      });
    }

    return this.get(campaign.id, userOrgId, userRole);
  }

  async update(id: string, userOrgId: string | null, userRole: string, dto: unknown) {
    await this.get(id, userOrgId, userRole);
    const data = UpdateCampaignSchema.parse(dto);

    if (data.state) {
      const current = await prisma.campaign.findUnique({ where: { id } });
      const allowed = STATE_TRANSITIONS[current?.state ?? 'draft'] ?? [];
      if (!allowed.includes(data.state) && current?.state !== data.state) {
        throw new BadRequestException({
          code: 'INVALID_STATE',
          message: `Cannot transition from ${current?.state} to ${data.state}`,
        });
      }
    }

    await prisma.campaign.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.scriptId !== undefined ? { scriptId: data.scriptId } : {}),
        ...(data.integrationId !== undefined ? { integrationId: data.integrationId } : {}),
        ...(data.callerIdId !== undefined ? { callerIdId: data.callerIdId } : {}),
        ...(data.dialMode !== undefined ? { dialMode: data.dialMode } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.phoneNumberId !== undefined ? { phoneNumberId: data.phoneNumberId } : {}),
        ...(data.maxAttempts !== undefined ? { maxAttempts: data.maxAttempts } : {}),
        ...(data.retryDelayMin !== undefined ? { retryDelayMin: data.retryDelayMin } : {}),
        ...(data.concurrency !== undefined ? { concurrency: data.concurrency } : {}),
        ...(data.callingHoursStart !== undefined ? { callingHoursStart: data.callingHoursStart } : {}),
        ...(data.callingHoursEnd !== undefined ? { callingHoursEnd: data.callingHoursEnd } : {}),
        ...(data.workingDays !== undefined ? { workingDays: data.workingDays } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate ? new Date(data.startDate) : null } : {}),
        ...(data.endDate !== undefined ? { endDate: data.endDate ? new Date(data.endDate) : null } : {}),
      },
    });

    if (data.agentIds) {
      await prisma.campaignAgent.deleteMany({ where: { campaignId: id } });
      if (data.agentIds.length) {
        await prisma.campaignAgent.createMany({
          data: data.agentIds.map((agentId) => ({ campaignId: id, agentId })),
        });
      }
    }

    return this.get(id, userOrgId, userRole);
  }

  async transition(id: string, userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const current = await this.get(id, userOrgId, userRole);
    const { action } = CampaignStateActionSchema.parse(dto);

    const actionMap: Record<string, CampaignState> = {
      test: 'testing',
      activate: 'ready',
      start: 'running',
      pause: 'paused',
      stop: 'stopped',
      archive: 'archived',
    };

    const nextState = actionMap[action];
    if (!nextState) throw new BadRequestException({ code: 'INVALID_ACTION', message: 'Unknown action' });

    if (action === 'start') {
      const checklist = await this.validateForStart(id, userOrgId, userRole);
      if (!checklist.ok) {
        throw new BadRequestException({ code: 'NOT_READY', message: checklist.reasons.join('; ') });
      }
    }

    await prisma.campaign.update({ where: { id }, data: { state: nextState } });

    const orgUsers = await prisma.user.findMany({
      where: { organizationId: current.organizationId, role: { in: ['TENANT_ADMIN', 'SUPERVISOR'] } },
      select: { id: true },
    });
    for (const u of orgUsers) {
      await this.notifications.create({
        userId: u.id,
        organizationId: current.organizationId,
        type: 'campaign_state',
        title: `Campaign ${current.name}: ${nextState}`,
        body: `State changed to ${nextState}`,
        href: '/app/campaigns',
        metadata: { campaignId: id, state: nextState },
      });
    }

    return this.get(id, userOrgId, userRole);
  }

  async validateForStart(campaignId: string, userOrgId: string | null, userRole: string) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { agents: true },
    });
    if (!campaign) return { ok: false, reasons: ['Campaign not found'], checks: [] };

    assertTenantAccess(userRole, userOrgId, campaign.organizationId);

    const reasons: string[] = [];
    const checks: { id: string; label: string; pass: boolean }[] = [];

    const scriptOk = Boolean(campaign.scriptId);
    checks.push({ id: 'script', label: 'Script assigned', pass: scriptOk });
    if (!scriptOk) reasons.push('Script not assigned');

    const numberOk = Boolean(campaign.phoneNumberId || campaign.callerIdId);
    checks.push({
      id: 'caller_id',
      label: 'Caller ID / DID assigned',
      pass: numberOk,
    });
    if (!numberOk) reasons.push('Caller ID or DID number not assigned');

    const agentsOk = campaign.agents.length > 0;
    checks.push({ id: 'agents', label: 'Agents assigned', pass: agentsOk });
    if (!agentsOk) reasons.push('No agents assigned');

    const hopperCount = await prisma.dialerHopperEntry.count({ where: { campaignId } });
    const leadsOk = hopperCount > 0 || campaign.leadCount > 0;
    checks.push({ id: 'leads', label: 'Leads in hopper', pass: leadsOk });
    if (!leadsOk) reasons.push('No leads in campaign');

    const hoursOk = withinCallingHours(campaign.callingHoursStart, campaign.callingHoursEnd);
    checks.push({ id: 'hours', label: 'Within calling hours', pass: hoursOk });
    if (!hoursOk) reasons.push('Outside calling hours');

    const daysOk = isWorkingDay(campaign.workingDays);
    checks.push({ id: 'days', label: 'Working day', pass: daysOk });
    if (!daysOk) reasons.push('Not a configured working day');

    if (campaign.state !== 'ready' && campaign.state !== 'paused') {
      checks.push({ id: 'state', label: 'Campaign ready to launch', pass: false });
      reasons.push(`Campaign must be ready or paused (current: ${campaign.state})`);
    } else {
      checks.push({ id: 'state', label: 'Campaign ready to launch', pass: true });
    }

    return { ok: reasons.length === 0, reasons, checks };
  }

  async assignLeads(campaignId: string, userOrgId: string | null, userRole: string, leadIds: string[]) {
    const campaign = await this.get(campaignId, userOrgId, userRole);
    await prisma.dialerHopperEntry.createMany({
      data: leadIds.map((leadId, i) => ({
        organizationId: campaign.organizationId,
        campaignId,
        leadId,
        priority: i,
      })),
      skipDuplicates: true,
    });
    const count = await prisma.dialerHopperEntry.count({ where: { campaignId } });
    await prisma.campaign.update({ where: { id: campaignId }, data: { leadCount: count } });
    return { leadCount: count };
  }

  async delete(id: string, userOrgId: string | null, userRole: string) {
    const campaign = await this.get(id, userOrgId, userRole);
    if (campaign.state === 'running') {
      throw new BadRequestException({ code: 'RUNNING', message: 'Stop campaign before delete' });
    }
    await prisma.campaign.delete({ where: { id } });
    return { success: true };
  }
}
