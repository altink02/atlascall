import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { TelephonyService } from '../telephony/telephony.service.js';
import { PreDialGateService } from '../compliance/pre-dial-gate.service.js';
import { CallbacksService } from '../callbacks/callbacks.service.js';
import { BillingService } from '../billing/billing.service.js';
import { HopperLeaseService } from './hopper-lease.service.js';
import {
  DialNextSchema,
  ManualDialSchema,
  DialerStateSchema,
  CompleteWrapUpSchema,
  SkipLeadSchema,
  RenewLeaseSchema,
} from './dto/dialer.dto.js';
import { resolveCallbackDue } from '../common/callback-time.js';
import { resolveScriptVersionLabel } from '../scripts/script-version.js';

const prisma = new PrismaClient();

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('33') && digits.length === 11) return '+' + digits;
  if (digits.startsWith('0') && digits.length === 10) return '+33' + digits.slice(1);
  return phone.startsWith('+') ? phone : '+' + digits;
}

@Injectable()
export class DialerService {
  constructor(
    private readonly telephony: TelephonyService,
    private readonly preDial: PreDialGateService,
    private readonly callbacks: CallbacksService,
    private readonly billing: BillingService,
    private readonly hopper: HopperLeaseService,
  ) {}

  async setPresence(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = DialerStateSchema.parse(dto);
    if (!userOrgId) {
      if (userRole === 'PLATFORM_SUPER_ADMIN' && data.campaignId) {
        const camp = await prisma.campaign.findUnique({
          where: { id: data.campaignId },
          select: { organizationId: true },
        });
        if (camp?.organizationId) userOrgId = camp.organizationId;
      }
      if (!userOrgId) {
        throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
      }
    }

    return prisma.agentPresence.upsert({
      where: { userId },
      create: {
        userId,
        organizationId: userOrgId,
        status: data.status ?? 'offline',
        pauseReason: data.status === 'paused' ? (data.pauseReason ?? null) : null,
        campaignId: data.campaignId ?? null,
      },
      update: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.status === 'paused'
          ? { pauseReason: data.pauseReason ?? null }
          : data.status !== undefined
            ? { pauseReason: null }
            : data.pauseReason !== undefined
              ? { pauseReason: data.pauseReason }
              : {}),
        ...(data.campaignId !== undefined ? { campaignId: data.campaignId } : {}),
      },
    });
  }

  async getPresence(userId: string) {
    const row = await prisma.agentPresence.findUnique({ where: { userId } });
    return {
      status: row?.status ?? 'offline',
      pauseReason: row?.pauseReason ?? null,
      campaignId: row?.campaignId ?? null,
      updatedAt: row?.updatedAt?.toISOString() ?? null,
    };
  }

  /** Agents must be ready (or on_call/wrap_up mid-flow) to start outbound. */
  private async assertReadyToDial(userId: string) {
    const presence = await prisma.agentPresence.findUnique({ where: { userId } });
    if (!presence || presence.status === 'offline' || presence.status === 'paused') {
      throw new BadRequestException({
        code: 'AGENT_NOT_READY',
        message: presence?.status === 'paused'
          ? `Agent is on break (${presence.pauseReason ?? 'paused'}). Set presence to ready before dialing.`
          : 'Set presence to ready before dialing.',
      });
    }
  }

  async getNextLead(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const { campaignId } = DialNextSchema.parse(dto);
    if (!userOrgId) {
      if (userRole === 'PLATFORM_SUPER_ADMIN') {
        const camp = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { organizationId: true } });
        if (camp?.organizationId) userOrgId = camp.organizationId;
      }
      if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }
    await this.assertReadyToDial(userId);

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { agents: true },
    });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (campaign.organizationId !== userOrgId) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    if (campaign.state !== 'running') {
      throw new BadRequestException({ code: 'CAMPAIGN_NOT_RUNNING', message: 'Campaign must be running' });
    }
    if (!campaign.agents.some((a) => a.agentId === userId) && userRole === 'AGENT') {
      throw new ForbiddenException({ code: 'NOT_ASSIGNED', message: 'Not assigned to campaign' });
    }

    const claim = await this.hopper.claimNext(campaignId, userId);
    if (!claim) {
      return { lead: null, message: 'Queue empty' };
    }

    const lead = await prisma.lead.findUnique({ where: { id: claim.leadId } });
    return {
      lead,
      hopperEntryId: claim.entryId,
      leaseToken: claim.leaseToken,
      leaseExpiresAt: claim.leaseExpiresAt.toISOString(),
      campaign,
    };
  }

  async dialNext(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const next = await this.getNextLead(userId, userOrgId, userRole, dto);
    if (!next.lead || !next.campaign) return next;

    return this.placeOutboundCall({
      userId,
      userOrgId,
      userRole,
      lead: next.lead,
      campaign: next.campaign,
      unlockHopperOnFail: true,
    });
  }

  /**
   * Manual / power dial: agent types a number (or picks a known lead) and dials.
   * Mirrors VICIdial ManualDialer / Agent API external_dial — not hopper-driven.
   */
  async manualDial(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = ManualDialSchema.parse(dto);
    const campaignForOrg = await prisma.campaign.findUnique({ where: { id: data.campaignId }, select: { organizationId: true } });
    if (!userOrgId) {
      if (userRole === 'PLATFORM_SUPER_ADMIN' && campaignForOrg?.organizationId) {
        userOrgId = campaignForOrg.organizationId;
      } else {
        throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
      }
    }
    await this.assertReadyToDial(userId);

    const campaign = await prisma.campaign.findUnique({
      where: { id: data.campaignId },
      include: { agents: true },
    });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (campaign.state !== 'running') {
      throw new BadRequestException({ code: 'CAMPAIGN_NOT_RUNNING', message: 'Campaign must be running' });
    }
    if (!campaign.agents.some((a) => a.agentId === userId) && userRole === 'AGENT') {
      throw new ForbiddenException({ code: 'NOT_ASSIGNED', message: 'Not assigned to campaign' });
    }

    const phoneNormalized = normalizePhone(data.phone);
    if (phoneNormalized.replace(/\D/g, '').length < 8) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: 'Enter a valid phone number' });
    }

    let lead =
      data.leadId
        ? await prisma.lead.findFirst({
            where: { id: data.leadId, organizationId: userOrgId, deletedAt: null },
          })
        : await prisma.lead.findFirst({
            where: { organizationId: userOrgId, phoneNormalized, deletedAt: null },
          });

    if (data.leadId && lead && lead.phoneNormalized !== phoneNormalized) {
      lead = await prisma.lead.update({
        where: { id: lead.id },
        data: { phone: data.phone.trim(), phoneNormalized },
      });
    }

    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          organizationId: userOrgId,
          firstName: data.firstName?.trim() || 'Manual',
          lastName: data.lastName?.trim() || 'Dial',
          phone: data.phone.trim(),
          phoneNormalized,
          country: 'FR',
          source: 'manual_dial',
          status: 'new',
          consentStatus: 'granted',
          consentSource: 'agent_manual_dial',
          consentDate: new Date(),
        },
      });
    }

    return this.placeOutboundCall({
      userId,
      userOrgId,
      userRole,
      lead,
      campaign,
      unlockHopperOnFail: false,
      mode: 'manual',
    });
  }

  private async placeOutboundCall(args: {
    userId: string;
    userOrgId: string | null;
    userRole: string;
    lead: { id: string; phoneNormalized: string };
    campaign: { id: string; phoneNumberId: string | null; scriptId: string | null };
    unlockHopperOnFail: boolean;
    mode?: 'queue' | 'manual';
  }) {
    const { userId, userOrgId, userRole, lead, campaign, unlockHopperOnFail } = args;

    const health = await this.telephony.provider.healthCheck();
    const telephonyHealthy = health.status === 'healthy' || health.status === 'degraded';

    const gate = await this.preDial.evaluate({
      path: 'campaign',
      organizationId: userOrgId,
      userRole,
      destination: lead.phoneNormalized,
      telephonyHealthy,
      agentId: userId,
      leadId: lead.id,
      campaignId: campaign.id,
    });

    if (!gate.ok) {
      if (unlockHopperOnFail) {
        // Transient / compliance blocks unlock (do not delete) so another cycle can retry.
        // Permanent DNC / consent withdrawal removes the lead from the hopper.
        const permanent =
          gate.code === 'DNC_SUPPRESSED' ||
          gate.code === 'MISSING_REQUIRED_CONSENT' ||
          gate.codes.includes('DNC_SUPPRESSED');
        if (permanent) {
          await this.hopper.remove(campaign.id, lead.id);
        } else {
          await this.hopper.release(campaign.id, lead.id, userId, { bumpPriority: 3 });
        }
      }
      return {
        blocked: true,
        reasons: gate.reasons,
        codes: gate.codes,
        code: gate.code,
        lead,
      };
    }

    if (userOrgId) {
      const org = await prisma.organization.findUnique({ where: { id: userOrgId } });
      const { assertOrgOperableMutation } = await import('../common/org-operable.js');
      assertOrgOperableMutation(org);
      const sub = await prisma.subscription.findUnique({ where: { organizationId: userOrgId } });
      if (sub) {
        const entitlements = this.billing.entitlementsFor({
          organizationId: userOrgId,
          planCode: sub.planCode,
          status: sub.status,
          seatsUsed: sub.seatsUsed,
          didsUsed: sub.didsUsed,
          minutesUsed: sub.minutesUsed,
          manualSuspend: !!(org?.manualSuspend || org?.status === 'suspended' || org?.status === 'archived'),
        });
        try {
          this.billing.assertCanDial(entitlements);
        } catch (e) {
          throw new BadRequestException({
            code: 'BILLING_BLOCKED',
            message: e instanceof Error ? e.message : 'Billing blocked',
          });
        }
      }
    }

    let fromNumber = '+33000000000';
    if (campaign.phoneNumberId) {
      const did = await prisma.didNumber.findUnique({ where: { id: campaign.phoneNumberId } });
      if (did?.e164) fromNumber = did.e164;
    }

    const scriptVersion = await resolveScriptVersionLabel(campaign.scriptId);
    const callId = randomUUID();
    const call = await prisma.call.create({
      data: {
        id: callId,
        leadId: lead.id,
        agentId: userId,
        campaignId: campaign.id,
        direction: 'outbound',
        fromNumber,
        toNumber: lead.phoneNormalized,
        status: 'initiated',
        organizationId: userOrgId,
        scriptVersion,
      },
    });

    if (scriptVersion) {
      await prisma.callEvent.create({
        data: {
          callId,
          phase: 'script_attached',
          detail: scriptVersion,
        },
      }).catch(() => undefined);
    }

    await prisma.agentPresence.upsert({
      where: { userId },
      create: {
        userId,
        organizationId: userOrgId!,
        status: 'on_call',
        currentCallId: callId,
        campaignId: campaign.id,
      },
      update: {
        status: 'on_call',
        currentCallId: callId,
        campaignId: campaign.id,
      },
    });

    // Prefer integration-aware outbound (CommPeak / selected trunk) over raw mock placeCall.
    try {
      const campaignRow = await prisma.campaign.findUnique({
        where: { id: campaign.id },
        select: { integrationId: true, callerIdId: true, phoneNumberId: true },
      });
      const integrationId = campaignRow?.integrationId ?? undefined;
      const demoCli = new Set(["+33158990001", "+33000000000"]);
      let callerId =
        fromNumber.startsWith("+33000000000") || demoCli.has(fromNumber) ? undefined : fromNumber;
      if (campaignRow?.callerIdId) {
        const cli = await prisma.callerId.findUnique({ where: { id: campaignRow.callerIdId } });
        // Skip seeded demo CLIs — live CommPeak requires a verified Allowed Caller ID.
        if (cli?.enabled && cli.e164 && !demoCli.has(cli.e164)) {
          callerId = cli.e164;
          fromNumber = cli.e164;
          await prisma.call.update({ where: { id: callId }, data: { fromNumber: cli.e164 } });
        }
      }
      const out = await this.telephony.placeOutbound({
        callId,
        destination: lead.phoneNormalized,
        agentId: userId,
        leadId: lead.id,
        campaignId: campaign.id,
        userRole,
        ...(userOrgId ? { organizationId: userOrgId } : {}),
        ...(integrationId ? { integrationId } : {}),
        ...(callerId ? { callerId } : {}),
      });

      // We already created a call row above for presence; sync the telephony result onto it.
      const statusMap: Record<string, 'ringing' | 'answered' | 'busy' | 'no_answer' | 'failed' | 'completed'> = {
        ringing: 'ringing',
        answered: 'answered',
        busy: 'busy',
        no_answer: 'no_answer',
        failed: 'failed',
        hangup: 'completed',
        transferred: 'completed',
      };

      const updated = await prisma.call.update({
        where: { id: out.callId },
        data: {
          leadId: lead.id,
          agentId: userId,
          campaignId: campaign.id,
          organizationId: userOrgId,
          status: statusMap[out.status] ?? (out.status === 'failed' ? 'failed' : 'ringing'),
          answeredAt: out.status === 'answered' ? new Date() : null,
          providerCallId: out.providerCallId,
          requestId: out.requestId,
          provider: out.provider,
          integrationId: out.integrationId,
          ...(out.diagnostic ? { diagnosticJson: out.diagnostic } : {}),
        },
      });

      await prisma.agentPresence.update({
        where: { userId },
        data: { currentCallId: updated.id },
      }).catch(() => undefined);

      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          attemptCount: { increment: 1 },
          lastCallAt: new Date(),
        },
      });

      return {
        call: updated,
        lead,
        provider: {
          providerCallId: out.providerCallId,
          status: out.status,
          detail: out.detail,
        },
        dialMode: args.mode ?? 'queue',
        telephonyMode: out.provider,
      };
    } catch (err) {
      await prisma.call.update({
        where: { id: callId },
        data: { status: 'failed', endedAt: new Date() },
      });
      if (unlockHopperOnFail) {
        await this.hopper.release(campaign.id, lead.id, userId, { bumpPriority: 2 });
      }
      const message = err instanceof Error ? err.message : 'Telephony error';
      if (message.includes('TELEPHONY_UNHEALTHY') || message.includes('not configured')) {
        throw new ServiceUnavailableException({
          code: 'TELEPHONY_UNHEALTHY',
          message: 'Add TELEPHONY_PROVIDER + API keys to enable live calling',
        });
      }
      throw new BadRequestException({ code: 'DIAL_FAILED', message });
    }
  }

  async completeWrapUp(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = CompleteWrapUpSchema.parse(dto);
    const call = await prisma.call.findUnique({ where: { id: data.callId } });
    if (!call) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Call not found' });
    if (call.agentId !== userId && userRole === 'AGENT') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not your call' });
    }

    const endedAt = new Date();
    const durationSec = call.answeredAt
      ? Math.floor((endedAt.getTime() - call.answeredAt.getTime()) / 1000)
      : 0;

    await prisma.call.update({
      where: { id: data.callId },
      data: {
        status:
          data.disposition === 'no_answer' || data.disposition === 'busy'
            ? data.disposition
            : 'completed',
        disposition: data.disposition,
        notes: data.notes ?? null,
        endedAt,
        durationSec,
      },
    });

    if (call.leadId) {
      const leadStatus =
        data.disposition === 'sale'
          ? 'won'
          : data.disposition === 'interested'
            ? 'interested'
            : data.disposition === 'callback'
              ? 'callback'
              : data.disposition === 'no_answer'
                ? 'no_answer'
                : data.disposition === 'busy'
                  ? 'busy'
                  : data.disposition === 'do_not_call'
                    ? 'do_not_call'
                    : data.disposition === 'not_interested' || data.disposition === 'wrong_number'
                      ? 'lost'
                      : 'contacted';

      await prisma.lead.update({
        where: { id: call.leadId },
        data: {
          lastContactAt: endedAt,
          status: leadStatus,
          ...(data.notes?.trim() ? { notes: data.notes.trim() } : {}),
        },
      });

      if (data.notes?.trim()) {
        const author = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        await prisma.leadNote.create({
          data: {
            leadId: call.leadId,
            authorId: userId,
            authorName: author?.name ?? 'Agent',
            body: data.notes.trim(),
          },
        });
      }
    }

    if (data.scheduleCallbackAt && call.leadId) {
      await this.callbacks.create(userId, userOrgId, userRole, {
        leadId: call.leadId,
        agentId: userId,
        scheduledAt: data.scheduleCallbackAt,
        reason: `Follow-up from call ${data.disposition}`,
        notes: data.notes,
        campaignId: call.campaignId ?? undefined,
      });
    } else if (data.callbackIn && call.leadId) {
      const due = resolveCallbackDue(data.callbackIn, data.scheduleCallbackAt);
      if (due) {
        await this.callbacks.create(userId, userOrgId, userRole, {
          leadId: call.leadId,
          agentId: userId,
          scheduledAt: due.toISOString(),
          reason: `Follow-up (${data.callbackIn}) from call ${data.disposition}`,
          notes: data.notes,
          campaignId: call.campaignId ?? undefined,
        });
      }
    }

    if (call.campaignId && call.leadId) {
      const unanswered = data.disposition === 'no_answer' || data.disposition === 'busy';
      if (unanswered) {
        await this.hopper.release(call.campaignId, call.leadId, userId, { bumpPriority: 5 });
      } else {
        await this.hopper.remove(call.campaignId, call.leadId);
      }
    }

    await prisma.agentPresence.updateMany({
      where: { userId },
      data: { status: 'wrap_up', currentCallId: null },
    });

    if (userOrgId && durationSec > 0) {
      await this.billing.recordMinutesUsed(userOrgId, durationSec);
    }

    await this.telephony.finalizeCallBilling(data.callId).catch(() => undefined);

    return { success: true, callId: data.callId };
  }

  async skipLead(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const { campaignId, leadId } = SkipLeadSchema.parse(dto);
    if (!userOrgId) {
      if (userRole === 'PLATFORM_SUPER_ADMIN') {
        const camp = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { organizationId: true } });
        if (camp?.organizationId) userOrgId = camp.organizationId;
      }
      if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    await this.hopper.release(campaignId, leadId, userId, { bumpPriority: 10 });

    return { skipped: true, leadId, campaignId };
  }

  async renewLease(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const { campaignId, leadId, leaseToken } = RenewLeaseSchema.parse(dto);
    if (!userOrgId) {
      if (userRole === 'PLATFORM_SUPER_ADMIN') {
        const camp = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { organizationId: true } });
        if (camp?.organizationId) userOrgId = camp.organizationId;
      }
      if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    const ok = await this.hopper.renew(campaignId, leadId, userId, leaseToken);
    if (!ok) {
      throw new BadRequestException({
        code: 'LEASE_NOT_HELD',
        message: 'Hopper lease expired or not held by this agent.',
      });
    }
    return { renewed: true, campaignId, leadId };
  }

  async expireStaleLeases(campaignId: string, userOrgId: string | null, userRole: string) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    const released = await this.hopper.expireStaleLeases(campaignId);
    return { released };
  }

  async pauseQueue(campaignId: string, userOrgId: string | null, userRole: string) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    await prisma.campaign.update({ where: { id: campaignId }, data: { state: 'paused' } });
    return { state: 'paused' };
  }

  async resumeQueue(campaignId: string, userOrgId: string | null, userRole: string) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Campaign not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    await prisma.campaign.update({ where: { id: campaignId }, data: { state: 'running' } });
    return { state: 'running' };
  }
}
