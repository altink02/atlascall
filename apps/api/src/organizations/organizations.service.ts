import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_RECORDING_RETENTION_DAYS } from "../common/recording-retention.js";

const prisma = new PrismaClient();

function clampRetentionDays(days: number): number {
  return Math.min(3650, Math.max(1, Math.floor(days)));
}

@Injectable()
export class OrganizationsService {
  async getMine(orgId: string | null, role: string) {
    if (!orgId) {
      throw new ForbiddenException({ code: "NO_ORG", message: "Organization required" });
    }
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        recordingRetentionDays: true,
        locale: true,
        timezone: true,
        currency: true,
      },
    });
    if (!org) throw new NotFoundException({ code: "NOT_FOUND", message: "Organization not found" });
    return {
      ...org,
      recordingRetentionDays: org.recordingRetentionDays ?? DEFAULT_RECORDING_RETENTION_DAYS,
      canEdit: role === "TENANT_ADMIN" || role === "PLATFORM_SUPER_ADMIN",
    };
  }

  async updateMine(
    orgId: string | null,
    role: string,
    dto: { recordingRetentionDays?: number },
  ) {
    if (!orgId) {
      throw new ForbiddenException({ code: "NO_ORG", message: "Organization required" });
    }
    if (role !== "TENANT_ADMIN" && role !== "PLATFORM_SUPER_ADMIN") {
      throw new ForbiddenException({
        code: "FORBIDDEN",
        message: "Only tenant admins can update organization settings",
      });
    }
    if (dto.recordingRetentionDays === undefined) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: "recordingRetentionDays required",
      });
    }
    const days = clampRetentionDays(dto.recordingRetentionDays);
    return prisma.organization.update({
      where: { id: orgId },
      data: { recordingRetentionDays: days },
      select: {
        id: true,
        name: true,
        recordingRetentionDays: true,
      },
    });
  }
}
