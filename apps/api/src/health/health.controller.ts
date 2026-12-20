import { Controller, Get, Inject, Headers, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import type { SystemHealthResponse } from "@atlascall/types";
import { HealthService } from "./health.service.js";
import { Public } from "../auth/public.decorator.js";

function requireHealthToken(token: string | undefined): void {
  const expected = process.env.HEALTH_INTERNAL_SECRET?.trim();
  if (!expected) {
    if (process.env.NODE_ENV === "production") {
      throw new UnauthorizedException({ code: "UNAUTHORIZED", message: "Health detail requires HEALTH_INTERNAL_SECRET" });
    }
    return;
  }
  const provided = Buffer.from(token ?? "", "utf8");
  const wanted = Buffer.from(expected, "utf8");
  const valid = provided.length === wanted.length && timingSafeEqual(provided, wanted);
  if (!valid) {
    throw new UnauthorizedException({ code: "UNAUTHORIZED", message: "Invalid health token" });
  }
}

@Controller("health")
export class HealthController {
  constructor(@Inject(HealthService) private readonly health: HealthService) {}

  /** Public liveness for load balancers (Render/Vercel). No dependency details. */
  @Public()
  @Get()
  liveRoot(): { status: "ok" } {
    return { status: "ok" };
  }

  /** Detailed component health — requires token in production. */
  @Public()
  @Get("detail")
  async getHealth(@Headers("x-health-token") token?: string): Promise<SystemHealthResponse> {
    requireHealthToken(token);
    return this.health.check();
  }

  @Public()
  @Get("live")
  live(): { status: "ok" } {
    return { status: "ok" };
  }

  @Public()
  @Get("ready")
  async ready(@Headers("x-health-token") token?: string): Promise<{ status: "ok" | "not_ready"; reason?: string }> {
    requireHealthToken(token);
    const report = await this.health.check();
    if (report.status === "unhealthy") {
      return { status: "not_ready", reason: "core components unhealthy" };
    }
    return { status: "ok" };
  }
}
