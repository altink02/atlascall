import { Inject, Injectable } from "@nestjs/common";
import { createConnection } from "node:net";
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
      await this.tcpComponent("postgres", "127.0.0.1", 5432, checkedAt),
      await this.tcpComponent("redis", "127.0.0.1", 6379, checkedAt),
      await this.telephonyComponent(checkedAt),
    ];

    return {
      status: rollup(components),
      version: "0.1.0",
      components,
      checkedAt,
    };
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

  private tcpComponent(
    name: string,
    host: string,
    port: number,
    checkedAt: string,
  ): Promise<ComponentHealth> {
    return new Promise((resolve) => {
      const socket = createConnection({ host, port });
      const finish = (status: HealthStatus, detail: string) => {
        socket.destroy();
        resolve({ name, status, detail, checkedAt });
      };
      socket.setTimeout(1200);
      socket.on("connect", () => finish("healthy", `port ${port} open`));
      socket.on("timeout", () =>
        finish("unknown", `port ${port} not reachable`),
      );
      socket.on("error", () =>
        finish("unknown", `port ${port} not reachable`),
      );
    });
  }
}

function rollup(components: ComponentHealth[]): HealthStatus {
  if (components.some((c) => c.status === "unhealthy")) return "unhealthy";
  if (components.some((c) => c.status === "degraded")) return "degraded";
  if (components.some((c) => c.status === "unknown")) return "degraded";
  return "healthy";
}
