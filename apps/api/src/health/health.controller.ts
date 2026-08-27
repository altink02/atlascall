import { Controller, Get, Inject } from "@nestjs/common";
import type { SystemHealthResponse } from "@atlascall/types";
import { HealthService } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(HealthService) private readonly health: HealthService) {}

  @Get()
  async getHealth(): Promise<SystemHealthResponse> {
    return this.health.check();
  }

  @Get("live")
  live(): { status: "ok" } {
    return { status: "ok" };
  }

  @Get("ready")
  async ready(): Promise<{ status: "ok" | "not_ready"; reason?: string }> {
    const report = await this.health.check();
    if (report.status === "unhealthy") {
      return { status: "not_ready", reason: "core components unhealthy" };
    }
    return { status: "ok" };
  }
}
