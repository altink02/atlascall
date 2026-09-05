import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import {
  CommPeakProvider,
  MockTelephonyProvider,
  TwilioTelephonyProvider,
  loadSipProviderConfig,
  type MakeCallResult,
  type SipCallPhase,
  type TelephonyProvider,
} from "@atlascall/telephony";

@Injectable()
export class TelephonyService implements OnModuleInit, OnModuleDestroy {
  readonly provider: TelephonyProvider;
  readonly mode: "mock" | "twilio" | "telnyx" | "commpeak";
  private readonly sipTrunk: CommPeakProvider | null;

  constructor() {
    const kind = (process.env.SIP_PROVIDER ?? process.env.TELEPHONY_PROVIDER ?? "mock")
      .trim()
      .toLowerCase();

    if (kind === "commpeak") {
      try {
        const cfg = loadSipProviderConfig(process.env);
        if (!cfg) throw new Error("SIP_PROVIDER=commpeak but config incomplete");
        const commpeak = new CommPeakProvider(cfg);
        this.provider = commpeak;
        this.sipTrunk = commpeak;
        this.mode = "commpeak";
        console.log(
          `Telephony: CommPeak SIP configured (${cfg.domain}:${cfg.port}/${cfg.transport})`,
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn(`TELEPHONY/SIP CommPeak config error (${msg}) — using mock`);
        this.provider = new MockTelephonyProvider();
        this.sipTrunk = null;
        this.mode = "mock";
      }
      return;
    }

    this.sipTrunk = null;
    this.mode = kind as "mock" | "twilio" | "telnyx" | "commpeak";

    if (kind === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const token = process.env.TWILIO_AUTH_TOKEN;
      const from = process.env.TWILIO_FROM_NUMBER ?? "+10000000000";
      if (sid && token) {
        this.provider = new TwilioTelephonyProvider(sid, token, from);
        console.log("Telephony: Twilio provider configured");
      } else {
        console.warn("TELEPHONY_PROVIDER=twilio but TWILIO_ACCOUNT_SID/AUTH_TOKEN missing — using mock");
        this.provider = new MockTelephonyProvider();
        this.mode = "mock";
      }
    } else if (kind === "telnyx") {
      console.warn("TELEPHONY_PROVIDER=telnyx — add Telnyx adapter when credentials ready; using mock");
      this.provider = new MockTelephonyProvider();
      this.mode = "mock";
    } else {
      this.provider = new MockTelephonyProvider();
      this.mode = "mock";
    }
  }

  isLive(): boolean {
    return this.mode !== "mock" && this.provider.name !== "mock";
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.provider.connect();
    } catch (e) {
      // Never crash API boot on SIP register/auth failures (e.g. UDP blocked on PaaS).
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`Telephony connect deferred (${msg}) — API stays up; retry on first call`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.provider.disconnect();
  }

  async testCall(destination: string): Promise<MakeCallResult> {
    if (this.sipTrunk) {
      return this.sipTrunk.makeCall(destination);
    }
    // Fallback mock path for local UI testing without CommPeak credentials.
    const mock = this.provider as MockTelephonyProvider;
    const placed = await mock.placeCall({
      idempotencyKey: `test-${destination}-${Date.now()}`,
      callId: `test-${Date.now()}`,
      leadId: "test-lead",
      campaignId: "test-campaign",
      agentId: "test-agent",
      toNumber: destination,
      fromNumber: process.env.SIP_CALLER_ID ?? "+10000000000",
    });
    return {
      callId: placed.providerCallId,
      status: placed.status === "answered" ? "answered" : placed.status === "failed" ? "failed" : "ringing",
    };
  }

  async getTestCallStatus(callId: string): Promise<SipCallPhase | string> {
    if (this.sipTrunk) return this.sipTrunk.getSipCallStatus(callId);
    return this.provider.getCallStatus(callId);
  }

  async hangupTestCall(callId: string): Promise<void> {
    if (this.sipTrunk) {
      await this.sipTrunk.hangup(callId);
      return;
    }
    await this.provider.hangupCall(callId);
  }
}
