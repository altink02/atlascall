import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import {
  MockTelephonyProvider,
  TwilioTelephonyProvider,
  type TelephonyProvider,
} from "@atlascall/telephony";

@Injectable()
export class TelephonyService implements OnModuleInit, OnModuleDestroy {
  readonly provider: TelephonyProvider;
  readonly mode: "mock" | "twilio" | "telnyx";

  constructor() {
    const kind = process.env.TELEPHONY_PROVIDER ?? "mock";
    this.mode = kind as "mock" | "twilio" | "telnyx";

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
      }
    } else if (kind === "telnyx") {
      console.warn("TELEPHONY_PROVIDER=telnyx — add Telnyx adapter when credentials ready; using mock");
      this.provider = new MockTelephonyProvider();
    } else {
      this.provider = new MockTelephonyProvider();
    }
  }

  isLive(): boolean {
    return this.mode !== "mock" && this.provider.name !== "mock";
  }

  async onModuleInit(): Promise<void> {
    await this.provider.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.provider.disconnect();
  }
}
