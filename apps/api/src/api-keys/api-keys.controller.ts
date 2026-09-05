import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { assertNotImpersonating } from "../common/impersonation.js";
import { FeatureFlagsService } from "../feature-flags/feature-flags.service.js";

const prisma = new PrismaClient();

const CreateSchema = z.object({
  name: z.string().min(2).max(80),
  scopes: z.array(z.string()).default(["read"]),
  organizationId: z.string().optional(),
});

function hashKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

@Controller("api-keys")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ApiKeysController {
  constructor(@Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService) {}

  @Get()
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async list(@CurrentUser() user: { role: string; orgId?: string | null; sub: string }) {
    const where =
      user.role === "PLATFORM_SUPER_ADMIN"
        ? {}
        : { organizationId: user.orgId ?? "__none__" };
    const items = await prisma.apiKey.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        status: true,
        organizationId: true,
        lastUsedAt: true,
        createdAt: true,
        revokedAt: true,
      },
    });
    return { success: true, data: { items }, error: null };
  }

  @Post()
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async create(
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string; impersonatorId?: string },
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const orgForFlag =
      user.role === "PLATFORM_SUPER_ADMIN" ? null : user.orgId ?? null;
    await this.flags.assertEnabled("api_keys", orgForFlag);
    const parsed = CreateSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "Invalid API key request" });
    }
    const orgId =
      user.role === "PLATFORM_SUPER_ADMIN"
        ? parsed.data.organizationId ?? user.orgId ?? null
        : user.orgId ?? null;
    if (!orgId && user.role !== "PLATFORM_SUPER_ADMIN") {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }

    const raw = `ak_live_${randomBytes(24).toString("base64url")}`;
    const keyPrefix = raw.slice(0, 12);
    const row = await prisma.apiKey.create({
      data: {
        name: parsed.data.name,
        keyPrefix,
        keyHash: hashKey(raw),
        scopes: parsed.data.scopes,
        organizationId: orgId,
        createdById: user.sub,
      },
    });

    await prisma.auditLog
      .create({
        data: {
          userId: user.sub,
          userEmail: "system",
          organizationId: orgId,
          action: "API_KEY_CREATED",
          entityType: "ApiKey",
          entityId: row.id,
          details: { name: row.name, keyPrefix },
        },
      })
      .catch(() => undefined);

    return {
      success: true,
      data: {
        id: row.id,
        name: row.name,
        keyPrefix: row.keyPrefix,
        scopes: row.scopes,
        /** Shown once — store securely; never returned again. */
        apiKey: raw,
      },
      error: null,
    };
  }

  @Delete(":id")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async revoke(
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string; impersonatorId?: string },
    @Param("id") id: string,
  ) {
    assertNotImpersonating(user);
    const key = await prisma.apiKey.findUnique({ where: { id } });
    if (!key) throw new BadRequestException({ code: "NOT_FOUND", message: "API key not found" });
    if (user.role !== "PLATFORM_SUPER_ADMIN" && key.organizationId !== user.orgId) {
      throw new BadRequestException({ code: "FORBIDDEN", message: "Cross-tenant access denied" });
    }
    await prisma.apiKey.update({
      where: { id },
      data: { status: "revoked", revokedAt: new Date() },
    });
    await prisma.auditLog
      .create({
        data: {
          userId: user.sub,
          userEmail: "system",
          organizationId: key.organizationId,
          action: "API_KEY_REVOKED",
          entityType: "ApiKey",
          entityId: id,
          details: {},
        },
      })
      .catch(() => undefined);
    return { success: true, data: { id, status: "revoked" }, error: null };
  }
}

/** Exported for future request auth middleware. */
export function verifyApiKeyHash(rawKey: string, keyHash: string): boolean {
  return hashKey(rawKey) === keyHash;
}
