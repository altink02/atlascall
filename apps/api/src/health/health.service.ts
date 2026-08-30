import { Inject, Injectable } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import type {
  ComponentHealth,
  HealthStatus,
  SystemHealthResponse,
} from "@atlascall/types";
import { TelephonyService } from "../telephony/telephony.service.js";

@Injectable()
export class HealthService {
  constructor(
    @Inject(TelephonyService) private readonly telephony: TelephonyService,
    @Inject(PrismaClient) private readonly prisma: PrismaClient,
  ) {}

  async check(): Promise<SystemHealthResponse> {
    const checkedAt = new Date().toISOString();
    const components: ComponentHealth[] = [
      {
        name: "api",
        status: "healthy",
        detail: "process up",
        checkedAt,
      },
      await this.postgresComponent(checkedAt),
      await this.redisComponent(checkedAt),
      await this.telephonyComponent(checkedAt),
    ];

    return {
      status: rollup(components),
      version: "0.1.0",
      components,
      checkedAt,
    };
  }

  private async postgresComponent(checkedAt: string): Promise<ComponentHealth> {
    if (!process.env.DATABASE_URL) {
      return {
        name: "postgres",
        status: "unhealthy",
        detail: "DATABASE_URL not set",
        checkedAt,
      };
    }
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { name: "postgres", status: "healthy", detail: "connected", checkedAt };
    } catch {
      return { name: "postgres", status: "unhealthy", detail: "connection failed", checkedAt };
    }
  }

  private async redisComponent(checkedAt: string): Promise<ComponentHealth> {
    if (!process.env.REDIS_URL) {
      return {
        name: "redis",
        status: "healthy",
        detail: "not configured (optional)",
        checkedAt,
      };
    }
    try {
      type RedisCtor = new (url: string, options?: object) => {
        connect(): Promise<void>;
        ping(): Promise<string>;
        disconnect(): void;
      };
      const Redis = (await import("ioredis")).default as unknown as RedisCtor;
      const client = new Redis(process.env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1200,
      });
      await client.connect();
      await client.ping();
      client.disconnect();
      return { name: "redis", status: "healthy", detail: "connected", checkedAt };
    } catch {
      return { name: "redis", status: "degraded", detail: "not reachable", checkedAt };
    }
  }

  private async telephonyComponent(checkedAt: string): Promise<ComponentHealth> {
    const h = await this.telephony.provider.healthCheck();
    const component: ComponentHealth = {
      name: `telephony:${this.telephony.provider.name}`,
      status: h.status,
      checkedAt,
    };
    if (h.details) {
      component.detail = h.details;
    }
    return component;
  }
}

function rollup(components: ComponentHealth[]): HealthStatus {
  if (components.some((c) => c.status === "unhealthy")) return "unhealthy";
  if (components.some((c) => c.status === "degraded")) return "degraded";
  if (components.some((c) => c.status === "unknown")) return "degraded";
  return "healthy";
}
