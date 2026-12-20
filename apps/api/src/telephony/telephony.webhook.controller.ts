import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { timingSafeEqual } from "node:crypto";
import { Public } from "../auth/public.decorator.js";
import { RateLimit } from "../common/rate-limit.decorator.js";
import { isTwilioWebhookAuthorized } from "./twilio-webhook-auth.js";
import { prisma } from "../common/prisma.js";

type WebhookPayload = {
  callId?: string;
  CallSid?: string;
  CallStatus?: string;
  CallDuration?: string;
  event?: string;
  status?: string;
};

function verifyTelephonySecret(header: string | undefined): boolean {
  const expected = process.env.TELEPHONY_WEBHOOK_SECRET?.trim();
  if (!expected) {
    // Twilio status callbacks cannot easily send our custom secret header.
    // Prefer dedicated /webhooks/twilio/status for Twilio; keep secret for generic providers.
    return process.env.NODE_ENV !== "production";
  }
  if (!header) return false;
  try {
    const a = Buffer.from(header);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Rebuild the public origin from proxy headers so signature checks match Twilio. */
function requestOrigin(request: FastifyRequest | undefined): string | undefined {
  if (!request) return undefined;
  const rawHost = request.headers["x-forwarded-host"] ?? request.headers.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost?.split(",")[0]?.trim();
  if (!host) return undefined;
  const rawProto = request.headers["x-forwarded-proto"];
  const proto = (Array.isArray(rawProto) ? rawProto[0] : rawProto?.split(",")[0]?.trim()) ?? "https";
  return `${proto}://${host}`;
}

let warnedTwilioSkip = false;

function assertTwilioSignature(
  request: FastifyRequest | undefined,
  signature: string | undefined,
  body: unknown,
): void {
  const authorized = isTwilioWebhookAuthorized({
    signature,
    rawUrl: request?.raw?.url ?? request?.url,
    params: (body ?? {}) as Record<string, unknown>,
    requestOrigin: requestOrigin(request),
    onSkip: (reason) => {
      if (warnedTwilioSkip) return;
      warnedTwilioSkip = true;
      console.warn(`[telephony] ${reason}`);
    },
  });
  if (!authorized) {
    throw new UnauthorizedException({
      code: "INVALID_TWILIO_SIGNATURE",
      message: "Webhook signature verification failed",
    });
  }
}

function outboundTwimlXml(): string {
  // Honest TwiML: callee hears a short announcement. Agent mic is NOT bridged yet.
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US">
    This is an Atlas Call live telephony test. The callee path is real. Agent talk path is not connected yet.
  </Say>
  <Pause length="20"/>
  <Say voice="alice" language="en-US">Ending test call. Goodbye.</Say>
  <Hangup/>
</Response>`;
}

@Controller("telephony")
export class TelephonyWebhookController {
  /**
   * Twilio Voice URL — fetched by Twilio when the callee answers / call connects.
   * Public (no JWT). Used as TWILIO_TWIML_URL for trial/live outbound tests.
   */
  @Public()
  @Get("twiml/outbound")
  @Post("twiml/outbound")
  @RateLimit({ limit: 240, windowMs: 60_000 })
  @Header("Content-Type", "text/xml; charset=utf-8")
  outboundTwiml() {
    return outboundTwimlXml();
  }

  /**
   * Twilio StatusCallback (form-urlencoded). Maps CallSid → Call.providerCallId.
   * Optional ?atlasCallId= our Call.id when placed from AtlasCall.
   */
  @Public()
  @Post("webhooks/twilio/status")
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 240, windowMs: 60_000 })
  async twilioStatus(
    @Body() body: WebhookPayload,
    @Query("atlasCallId") atlasCallId?: string,
    @Headers("x-twilio-signature") signature?: string,
    @Req() request?: FastifyRequest,
  ) {
    assertTwilioSignature(request, signature, body);
    return this.applyTwilioStatus(body, atlasCallId);
  }

  /** Shared status mutation — runs only after the signature check above. */
  private async applyTwilioStatus(body: WebhookPayload, atlasCallId?: string) {
    const callSid = (body.CallSid ?? "").trim();
    const statusRaw = (body.CallStatus ?? body.status ?? "").toLowerCase();
    const statusMap: Record<string, string> = {
      queued: "ringing",
      ringing: "ringing",
      "in-progress": "answered",
      completed: "completed",
      busy: "busy",
      "no-answer": "no_answer",
      failed: "failed",
      canceled: "failed",
    };
    const mapped = statusMap[statusRaw];
    if (!mapped) {
      return { ok: true, ignored: true, status: statusRaw, callSid };
    }

    const where = atlasCallId?.trim()
      ? { id: atlasCallId.trim() }
      : callSid
        ? { providerCallId: callSid }
        : null;
    if (!where) return { ok: true, message: "No call identity" };

    await prisma.call.updateMany({
      where,
      data: {
        status: mapped as "ringing" | "answered" | "busy" | "no_answer" | "failed" | "completed",
        ...(mapped === "answered" ? { answeredAt: new Date() } : {}),
        ...(mapped === "completed" || mapped === "busy" || mapped === "no_answer" || mapped === "failed"
          ? { endedAt: new Date() }
          : {}),
        ...(callSid ? { providerCallId: callSid } : {}),
      },
    });

    return { ok: true, callSid, status: mapped, atlasCallId: atlasCallId ?? null };
  }

  @Public()
  @Post("webhooks/:provider")
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 120, windowMs: 60_000 })
  async handle(
    @Param("provider") provider: string,
    @Body() body: WebhookPayload,
    @Headers("x-telephony-secret") secretHeader: string | undefined,
    @Headers("x-twilio-signature") twilioSignature?: string,
    @Req() request?: FastifyRequest,
  ) {
    if (provider === "twilio") {
      // Prefer /webhooks/twilio/status; Twilio always signs, so verify here too.
      assertTwilioSignature(request, twilioSignature, body);
      const atlasCallId =
        typeof request?.query === "object" && request.query
          ? (request.query as { atlasCallId?: string }).atlasCallId
          : undefined;
      return this.applyTwilioStatus(body, atlasCallId);
    }
    if (!verifyTelephonySecret(secretHeader)) {
      throw new UnauthorizedException({ code: "UNAUTHORIZED", message: "Invalid telephony webhook secret" });
    }

    const callId = body.callId;
    const statusRaw = (body.CallStatus ?? body.status ?? body.event ?? "").toLowerCase();

    if (!callId) {
      return { ok: true, provider, message: "Webhook received (no callId)" };
    }

    const statusMap: Record<string, string> = {
      ringing: "ringing",
      "in-progress": "answered",
      answered: "answered",
      completed: "completed",
      busy: "busy",
      "no-answer": "no_answer",
      failed: "failed",
      hangup: "completed",
    };

    const mapped = statusMap[statusRaw];
    if (mapped) {
      await prisma.call.updateMany({
        where: { id: callId },
        data: {
          status: mapped as "ringing" | "answered" | "busy" | "no_answer" | "failed" | "completed",
          ...(mapped === "answered" ? { answeredAt: new Date() } : {}),
          ...(mapped === "completed" ? { endedAt: new Date() } : {}),
        },
      });
    }

    return { ok: true, provider, callId, status: mapped ?? statusRaw };
  }
}
