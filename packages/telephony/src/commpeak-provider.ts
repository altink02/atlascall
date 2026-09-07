import { randomUUID } from "node:crypto";
import type {
  CallOutcome,
  PlaceCallInput,
  PlaceCallResult,
  TelephonyHealth,
  TelephonyProvider,
} from "./types.js";
import type {
  MakeCallOptions,
  MakeCallResult,
  SipCallPhase,
  SipProviderConfig,
  SipTransport,
  SipTrunkProvider,
  SipUaClient,
} from "./sip-types.js";
import { safeSipLogMessage, validateE164 } from "./sip-types.js";
import { UdpSipUaClient } from "./udp-sip-ua.js";

type TrackedCall = {
  callId: string;
  destination: string;
  phase: SipCallPhase;
  detail?: string;
  startedAt: number;
  answeredAt?: number;
  endedAt?: number;
};

const phaseToOutcome: Record<SipCallPhase, CallOutcome> = {
  initiating: "ringing",
  ringing: "ringing",
  answered: "answered",
  ended: "hangup",
  failed: "failed",
};

/**
 * Digest SIP trunk provider (CommPeak / DidHub / generic carrier).
 * Implements TelephonyProvider for the dialer + SipTrunkProvider for test-call APIs.
 */
export class CommPeakProvider implements TelephonyProvider, SipTrunkProvider {
  readonly name: string;
  private registered = false;
  private readonly calls = new Map<string, TrackedCall>();
  private readonly ua: SipUaClient;

  constructor(
    private readonly config: SipProviderConfig,
    ua?: SipUaClient,
  ) {
    this.name = (config.provider || "commpeak").trim().toLowerCase() || "commpeak";
    this.ua = ua ?? new UdpSipUaClient(config);
    this.ua.onEvent((event) => {
      if (event.type === "registered") {
        this.registered = true;
        this.log("registration success");
      }
      if (event.type === "registration_failed") {
        this.registered = false;
        this.log(`registration failure: ${event.code ?? ""} ${event.reason}`);
      }
      if (event.type === "invite_sent") {
        this.log(`outbound INVITE callId=${event.callId} to=${event.destination}`);
      }
      if (event.type === "response") {
        this.log(`SIP response callId=${event.callId} ${event.code} ${event.reason}`);
      }
      if (event.type === "call_state") {
        const call = this.calls.get(event.callId);
        if (!call) return;
        call.phase = event.phase;
        if (event.detail) call.detail = event.detail;
        if (event.phase === "answered") call.answeredAt = Date.now();
        if (event.phase === "ended" || event.phase === "failed") {
          call.endedAt = Date.now();
          const durationSec = Math.round(((call.endedAt ?? Date.now()) - call.startedAt) / 1000);
          this.log(
            `call ${event.phase} callId=${event.callId} durationSec=${durationSec}` +
              (event.detail ? ` reason=${event.detail}` : ""),
          );
        }
      }
    });
  }

  private log(message: string): void {
    console.info(`[telephony:${this.name}] ${safeSipLogMessage(message)}`);
  }

  async connect(options?: { strict?: boolean }): Promise<void> {
    await this.ua.start();
    try {
      await this.register();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Cloud hosts (e.g. Render) often block UDP SIP — retry once over TCP when dialing.
      if (
        options?.strict &&
        this.config.transport === "udp" &&
        /SIP_TIMEOUT|no response/i.test(msg)
      ) {
        this.log("UDP REGISTER timed out — retrying over TCP");
        try {
          await this.ua.stop();
          (this.config as { transport: SipTransport }).transport = "tcp";
          await this.ua.start();
          await this.register();
          return;
        } catch (e2) {
          const msg2 = e2 instanceof Error ? e2.message : String(e2);
          this.log(`connect: TCP fallback failed (${msg2})`);
          throw e2 instanceof Error ? e2 : new Error(msg2);
        }
      }
      this.log(`connect: register deferred (${msg})`);
      if (options?.strict) throw e instanceof Error ? e : new Error(msg);
    }
  }

  async disconnect(): Promise<void> {
    for (const [callId, call] of this.calls) {
      if (call.phase === "answered" || call.phase === "ringing" || call.phase === "initiating") {
        await this.hangup(callId).catch(() => undefined);
      }
    }
    await this.ua.stop();
    this.registered = false;
  }

  async register(): Promise<void> {
    await this.ua.register();
    this.registered = true;
  }

  async healthCheck(): Promise<TelephonyHealth> {
    if (!this.registered) {
      return {
        status: "unhealthy",
        checkedAt: new Date().toISOString(),
        details: `${this.name} SIP not registered`,
      };
    }
    return {
      status: "healthy",
      checkedAt: new Date().toISOString(),
      details: `${this.name} SIP registered @ ${this.config.domain}:${this.config.port}/${this.config.transport}`,
    };
  }

  private activeCallCount(): number {
    return [...this.calls.values()].filter(
      (c) => c.phase === "initiating" || c.phase === "ringing" || c.phase === "answered",
    ).length;
  }

  async makeCall(
    destinationNumber: string,
    options?: MakeCallOptions,
  ): Promise<MakeCallResult> {
    const destination = validateE164(destinationNumber);
    if (!this.registered) {
      await this.register();
    }
    if (this.activeCallCount() >= this.config.channelLimit) {
      throw new Error(
        `SIP_CHANNEL_LIMIT: max concurrent calls is ${this.config.channelLimit}`,
      );
    }

    // Prefer DB call id so UI polls and SIP events share one key.
    const callId = options?.callId?.trim() || randomUUID();
    this.calls.set(callId, {
      callId,
      destination,
      phase: "initiating",
      startedAt: Date.now(),
    });
    this.log(`call start callId=${callId} to=${destination}`);

    try {
      await this.ua.invite(
        destination,
        callId,
        options?.callerId ? { callerId: options.callerId } : undefined,
      );
      const phase = this.calls.get(callId)?.phase ?? "initiating";
      const detail = this.calls.get(callId)?.detail;
      return detail ? { callId, status: phase, detail } : { callId, status: phase };
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      const call = this.calls.get(callId);
      if (call) {
        call.phase = "failed";
        call.detail = detail;
        call.endedAt = Date.now();
      }
      this.log(`call failed callId=${callId} reason=${detail}`);
      return { callId, status: "failed", detail };
    }
  }

  async hangup(callId: string): Promise<void> {
    const call = this.calls.get(callId);
    if (!call) throw new Error(`Unknown call: ${callId}`);
    await this.ua.bye(callId);
    call.phase = "ended";
    call.endedAt = Date.now();
    const durationSec = Math.round((call.endedAt - call.startedAt) / 1000);
    this.log(`call end callId=${callId} durationSec=${durationSec}`);
  }

  async getSipCallStatus(callId: string): Promise<SipCallPhase> {
    const call = this.calls.get(callId);
    if (!call) throw new Error(`Unknown call: ${callId}`);
    return call.phase;
  }

  async placeCall(input: PlaceCallInput): Promise<PlaceCallResult> {
    const result = await this.makeCall(input.toNumber, {
      callId: input.callId,
      ...(input.fromNumber ? { callerId: input.fromNumber } : {}),
    });
    return {
      callId: input.callId,
      providerCallId: result.callId,
      status: phaseToOutcome[result.status],
    };
  }

  async hangupCall(providerCallId: string): Promise<void> {
    await this.hangup(providerCallId);
  }

  async getCallStatus(providerCallId: string): Promise<CallOutcome> {
    return phaseToOutcome[await this.getSipCallStatus(providerCallId)];
  }
}
