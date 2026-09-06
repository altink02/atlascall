import type {
  CallOutcome,
  PlaceCallInput,
  PlaceCallResult,
  TelephonyHealth,
  TelephonyProvider,
} from "./types.js";

/**
 * Twilio REST adapter — activates when TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN are set.
 * Requires TWILIO_FROM_NUMBER (E.164) for outbound caller ID.
 */
export class TwilioTelephonyProvider implements TelephonyProvider {
  readonly name = "twilio";
  private connected = false;
  private readonly twimlUrl: string;

  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly fromNumber: string,
    twimlUrl?: string,
  ) {
    const url = (twimlUrl ?? process.env.TWILIO_TWIML_URL ?? "").trim();
    if (!url) {
      throw new Error(
        "TWILIO_TWIML_URL_REQUIRED: refusing default demo.twilio.com TwiML for live calls",
      );
    }
    this.twimlUrl = url;
  }

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  private authHeader(): string {
    const cred = Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64");
    return `Basic ${cred}`;
  }

  async healthCheck(): Promise<TelephonyHealth> {
    if (!this.connected) {
      return { status: "unknown", checkedAt: new Date().toISOString(), details: "Not connected" };
    }
    try {
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}.json`,
        { headers: { Authorization: this.authHeader() } },
      );
      if (res.ok) {
        return { status: "healthy", checkedAt: new Date().toISOString(), details: "Twilio account reachable" };
      }
      return { status: "unhealthy", checkedAt: new Date().toISOString(), details: `HTTP ${res.status}` };
    } catch (e) {
      return {
        status: "unhealthy",
        checkedAt: new Date().toISOString(),
        details: e instanceof Error ? e.message : "Twilio unreachable",
      };
    }
  }

  async placeCall(input: PlaceCallInput): Promise<PlaceCallResult> {
    const statusCallback = process.env.TWILIO_STATUS_CALLBACK_URL;
    const body = new URLSearchParams({
      To: input.toNumber,
      From: input.fromNumber || this.fromNumber,
      Url: this.twimlUrl,
    });
    if (statusCallback) body.set("StatusCallback", statusCallback);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Calls.json`,
      {
        method: "POST",
        headers: {
          Authorization: this.authHeader(),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      },
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`TWILIO_DIAL_FAILED: ${res.status} ${errText.slice(0, 200)}`);
    }

    const json = (await res.json()) as { sid: string; status: string };
    const statusMap: Record<string, CallOutcome> = {
      queued: "ringing",
      ringing: "ringing",
      "in-progress": "answered",
      completed: "hangup",
      busy: "busy",
      "no-answer": "no_answer",
      failed: "failed",
    };

    return {
      callId: input.callId,
      providerCallId: json.sid,
      status: statusMap[json.status] ?? "ringing",
    };
  }

  async hangupCall(providerCallId: string): Promise<void> {
    await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Calls/${providerCallId}.json`,
      {
        method: "POST",
        headers: {
          Authorization: this.authHeader(),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ Status: "completed" }),
      },
    );
  }

  async getCallStatus(providerCallId: string): Promise<CallOutcome> {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Calls/${providerCallId}.json`,
      { headers: { Authorization: this.authHeader() } },
    );
    if (!res.ok) return "failed";
    const json = (await res.json()) as { status: string };
    const map: Record<string, CallOutcome> = {
      queued: "ringing",
      ringing: "ringing",
      "in-progress": "answered",
      completed: "hangup",
      busy: "busy",
      "no-answer": "no_answer",
      failed: "failed",
    };
    return map[json.status] ?? "ringing";
  }
}
