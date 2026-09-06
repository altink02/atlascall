import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service.js";

const prisma = new PrismaClient();

export type EmergencyStopStatus = {
  active: boolean;
  at: string | null;
  by: string | null;
  reason: string | null;
  stoppedCampaignIds: string[];
};

/**
 * Durable tenant emergency stop.
 * Stops running campaigns and blocks new outbound; does not hang up active calls.
 */
@Injectable()
export class EmergencyStopService {
  constructor(private readonly notifications: NotificationsService) {}

  async status(organizationId: string): Promise<EmergencyStopStatus> {
    const org = await prisma.organization.findUnique({ where: { id: organizationId } });
    if (!org) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization not found" });
    }
    return {
      active: org.outboundEmergencyStop,
      at: org.outboundEmergencyStopAt?.toISOString() ?? null,
      by: org.outboundEmergencyStopBy,
      reason: org.outboundEmergencyStopReason,
      stoppedCampaignIds: [],
    };
  }

  async activate(args: {
    organizationId: string;
    userId: string;
    userEmail?: string;
    reason?: string;
  }): Promise<EmergencyStopStatus> {
    const reason =
      (args.reason?.trim().slice(0, 500) ||
        "Emergency stop — new outbound dialing frozen; active calls preserved.");

    const running = await prisma.campaign.findMany({
      where: { organizationId: args.organizationId, state: "running" },
      select: { id: true, name: true },
    });

    await prisma.$transaction([
      prisma.organization.update({
        where: { id: args.organizationId },
        data: {
          outboundEmergencyStop: true,
          outboundEmergencyStopAt: new Date(),
          outboundEmergencyStopBy: args.userId,
          outboundEmergencyStopReason: reason,
        },
      }),
      ...(running.length
        ? [
            prisma.campaign.updateMany({
              where: {
                organizationId: args.organizationId,
                state: "running",
              },
              data: { state: "stopped" },
            }),
          ]
        : []),
    ]);

    await prisma.auditLog
      .create({
        data: {
          userId: args.userId,
          userEmail: args.userEmail ?? "unknown",
          organizationId: args.organizationId,
          action: "EMERGENCY_STOP",
          entityType: "Organization",
          entityId: args.organizationId,
          details: {
            reason,
            stoppedCampaignIds: running.map((c) => c.id),
            stoppedCampaignNames: running.map((c) => c.name),
          },
        },
      })
      .catch(() => undefined);

    const admins = await prisma.user.findMany({
      where: {
        organizationId: args.organizationId,
        role: { in: ["TENANT_ADMIN", "SUPERVISOR"] },
      },
      select: { id: true },
    });
    for (const u of admins) {
      await this.notifications
        .create({
          userId: u.id,
          organizationId: args.organizationId,
          type: "campaign_state",
          title: "Emergency stop activated",
          body: reason,
          href: "/app/campaigns",
          metadata: { emergencyStop: true, stopped: running.length },
        })
        .catch(() => undefined);
    }

    return {
      active: true,
      at: new Date().toISOString(),
      by: args.userId,
      reason,
      stoppedCampaignIds: running.map((c) => c.id),
    };
  }

  async resume(args: {
    organizationId: string;
    userId: string;
    userEmail?: string;
  }): Promise<EmergencyStopStatus> {
    const org = await prisma.organization.findUnique({ where: { id: args.organizationId } });
    if (!org) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization not found" });
    }
    if (!org.outboundEmergencyStop) {
      return {
        active: false,
        at: null,
        by: null,
        reason: null,
        stoppedCampaignIds: [],
      };
    }

    await prisma.organization.update({
      where: { id: args.organizationId },
      data: {
        outboundEmergencyStop: false,
        outboundEmergencyStopAt: null,
        outboundEmergencyStopBy: null,
        outboundEmergencyStopReason: null,
      },
    });

    await prisma.auditLog
      .create({
        data: {
          userId: args.userId,
          userEmail: args.userEmail ?? "unknown",
          organizationId: args.organizationId,
          action: "EMERGENCY_RESUME",
          entityType: "Organization",
          entityId: args.organizationId,
          details: { previousReason: org.outboundEmergencyStopReason },
        },
      })
      .catch(() => undefined);

    // Does not auto-restart campaigns — admin must start explicitly after preflight.
    return {
      active: false,
      at: null,
      by: null,
      reason: null,
      stoppedCampaignIds: [],
    };
  }

  assertOrgAccess(
    userRole: string,
    userOrgId: string | null,
    organizationId: string,
  ): void {
    if (userRole === "PLATFORM_SUPER_ADMIN") return;
    if (!userOrgId || userOrgId !== organizationId) {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "Access denied" });
    }
  }
}
