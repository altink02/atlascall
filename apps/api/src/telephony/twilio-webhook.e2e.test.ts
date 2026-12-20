import "reflect-metadata";
import { Controller, Get, Module } from "@nestjs/common";
import { APP_GUARD, NestFactory, Reflector } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { computeTwilioSignature } from "@atlascall/telephony";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const { updateMany } = vi.hoisted(() => ({ updateMany: vi.fn() }));

vi.mock("../common/prisma.js", () => ({
  prisma: { call: { updateMany } },
}));

vi.mock("../integrations/secret-crypto.js", () => ({
  sealSecret: (value: string) => value,
  unsealSecret: (value: string) => value,
  requireIntegrationPepper: () => "test-pepper-at-least-32-characters-long",
}));

import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { RateLimitGuard } from "../common/rate-limit.guard.js";
import { TelephonyWebhookController } from "./telephony.webhook.controller.js";

/**
 * Boots a real Nest + Fastify application containing the telephony webhook
 * controller and the global guards from `app.module.ts`. Only Prisma is doubled,
 * so the request path (global guards → Nest's urlencoded body parser → signature
 * check → call-state update) is exercised end to end.
 */
/** A route with no @Public() marker, to prove the global guard denies by default. */
@Controller("test-protected")
class ProtectedProbeController {
  @Get()
  ping() {
    return { ok: true };
  }
}

@Module({
  controllers: [TelephonyWebhookController, ProtectedProbeController],
  // Guards are constructed explicitly: vitest compiles with esbuild, which does
  // not emit `design:paramtypes`, so implicit Nest DI of `Reflector` is unavailable.
  providers: [
    Reflector,
    { provide: APP_GUARD, useValue: new RateLimitGuard(new Reflector()) },
    { provide: APP_GUARD, useValue: new JwtAuthGuard(new Reflector()) },
  ],
})
class WebhookTestModule {}

const AUTH_TOKEN = "unit-test-twilio-auth-token";
const PUBLIC_BASE = "https://api.atlascall.test";
const STATUS_PATH = "/telephony/webhooks/twilio/status?atlasCallId=call_123";
const FORM_BODY = "CallSid=CA1234567890&CallStatus=completed&CallDuration=42&AccountSid=AC1";

function signature(path = STATUS_PATH, body = FORM_BODY): string {
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(body)) params[key] = value;
  return computeTwilioSignature({ url: `${PUBLIC_BASE}${path}`, params, authToken: AUTH_TOKEN });
}

let app: NestFastifyApplication;

beforeAll(async () => {
  process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
  process.env.API_PUBLIC_URL = PUBLIC_BASE;
  process.env.NODE_ENV = "production";

  app = await NestFactory.create<NestFastifyApplication>(
    WebhookTestModule,
    new FastifyAdapter({ logger: false }),
    { rawBody: true },
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
});

function post(headers: Record<string, string>) {
  return app.inject({
    method: "POST",
    url: STATUS_PATH,
    headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
    payload: FORM_BODY,
  });
}

describe("POST /telephony/webhooks/twilio/status", () => {
  it("accepts a correctly signed Twilio callback and updates call state", async () => {
    updateMany.mockReset();
    const response = await post({ "x-twilio-signature": signature() });

    expect(response.statusCode).toBe(200);
    expect(updateMany).toHaveBeenCalledTimes(1);
    const arg = updateMany.mock.calls[0]?.[0] as { where: unknown; data: { status: string } };
    expect(arg.where).toEqual({ id: "call_123" });
    expect(arg.data.status).toBe("completed");
  });

  it("parses the form body instead of answering 415", async () => {
    updateMany.mockReset();
    const response = await post({ "x-twilio-signature": signature() });
    expect(response.statusCode).not.toBe(415);
    expect(response.json()).toMatchObject({ ok: true, callSid: "CA1234567890", status: "completed" });
  });

  it("rejects an unsigned callback (call-state spoofing)", async () => {
    updateMany.mockReset();
    const response = await post({});
    expect(response.statusCode).toBe(401);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects a forged signature", async () => {
    updateMany.mockReset();
    const response = await post({ "x-twilio-signature": "Zm9yZ2VkLXNpZ25hdHVyZQ==" });
    expect(response.statusCode).toBe(401);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects a signature replayed from another route", async () => {
    updateMany.mockReset();
    const response = await post({
      "x-twilio-signature": signature("/telephony/webhooks/commpeak"),
    });
    expect(response.statusCode).toBe(401);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("denies non-public routes by default (global guard)", async () => {
    const response = await app.inject({ method: "GET", url: "/test-protected" });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: "NO_TOKEN" });
  });

  it("is reachable without a JWT (public route) but still requires a signature", async () => {
    const response = await post({});
    // 401 from signature verification — not 403 from the global auth guard.
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: "INVALID_TWILIO_SIGNATURE" });
  });
});
