import {
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export type PlatformSettings = {
  maintenanceMode: boolean;
  maintenanceMessage: string;
};

const DEFAULTS: PlatformSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    "The platform is under maintenance. Please try again later.",
};

const PLATFORM_SETTINGS_ROW = "platform";

let cache: { at: number; value: PlatformSettings } | null = null;
const CACHE_MS = 3_000;

function asSettings(raw: unknown): PlatformSettings {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    maintenanceMode: Boolean(obj.maintenanceMode),
    maintenanceMessage:
      typeof obj.maintenanceMessage === "string" && obj.maintenanceMessage.trim()
        ? obj.maintenanceMessage.trim().slice(0, 500)
        : DEFAULTS.maintenanceMessage,
  };
}

@Injectable()
export class PlatformSettingsService {
  async get(): Promise<PlatformSettings> {
    const now = Date.now();
    if (cache && now - cache.at < CACHE_MS) return cache.value;

    const row = await prisma.platformSetting.findUnique({ where: { key: PLATFORM_SETTINGS_ROW } });
    const value = row ? asSettings(row.value) : { ...DEFAULTS };
    cache = { at: now, value };
    return value;
  }

  async update(
    patch: Partial<PlatformSettings>,
    updatedBy?: string | null,
  ): Promise<PlatformSettings> {
    const current = await this.get();
    const next: PlatformSettings = {
      maintenanceMode:
        patch.maintenanceMode !== undefined ? Boolean(patch.maintenanceMode) : current.maintenanceMode,
      maintenanceMessage:
        patch.maintenanceMessage !== undefined
          ? String(patch.maintenanceMessage).trim().slice(0, 500) || DEFAULTS.maintenanceMessage
          : current.maintenanceMessage,
    };

    await prisma.platformSetting.upsert({
      where: { key: PLATFORM_SETTINGS_ROW },
      create: {
        key: PLATFORM_SETTINGS_ROW,
        value: next as object,
        updatedBy: updatedBy ?? null,
      },
      update: {
        value: next as object,
        updatedBy: updatedBy ?? null,
      },
    });
    cache = { at: Date.now(), value: next };
    return next;
  }

  /** Platform super admins may always authenticate during maintenance. */
  async assertAllowsRole(role: string): Promise<void> {
    if (role === "PLATFORM_SUPER_ADMIN") return;
    const settings = await this.get();
    if (!settings.maintenanceMode) return;
    throw new ServiceUnavailableException({
      code: "MAINTENANCE_MODE",
      message: settings.maintenanceMessage,
    });
  }
}

/** Guard/helper without Nest DI (JwtAuthGuard). */
export async function assertRoleAllowedDuringMaintenance(role: string): Promise<void> {
  await new PlatformSettingsService().assertAllowsRole(role);
}
