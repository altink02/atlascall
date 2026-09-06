import type { InviteOptions, SipCallPhase, SipUaClient, SipUaEvent } from "./sip-types.js";

type ScriptedInvite = {
  responses: Array<{ code: number; reason: string; phase: SipCallPhase; delayMs?: number }>;
  failWith?: string;
};

/**
 * Deterministic SIP UA for unit tests — no network, no secrets logged.
 */
export class FakeSipUaClient implements SipUaClient {
  registered = false;
  registerFailReason: string | null = null;
  inviteScript: ScriptedInvite = {
    responses: [{ code: 180, reason: "Ringing", phase: "ringing" }],
  };
  inviteTimeoutMs = 0;
  private handlers: Array<(event: SipUaEvent) => void> = [];
  readonly invites: string[] = [];
  readonly inviteCallerIds: Array<string | undefined> = [];
  readonly byes: string[] = [];

  onEvent(handler: (event: SipUaEvent) => void): void {
    this.handlers.push(handler);
  }

  private emit(event: SipUaEvent): void {
    for (const h of this.handlers) h(event);
  }

  async start(): Promise<void> {}
  async stop(): Promise<void> {
    this.registered = false;
  }

  async register(): Promise<void> {
    if (this.registerFailReason) {
      this.emit({ type: "registration_failed", reason: this.registerFailReason, code: 403 });
      throw new Error(`SIP_REGISTER_FAILED: ${this.registerFailReason}`);
    }
    this.registered = true;
    this.emit({ type: "registered" });
  }

  async invite(destination: string, callId: string, _options?: InviteOptions): Promise<void> {
    this.invites.push(destination);
    this.inviteCallerIds.push(_options?.callerId);
    this.emit({ type: "invite_sent", callId, destination });
    this.emit({ type: "call_state", callId, phase: "initiating" });

    if (this.inviteTimeoutMs > 0) {
      await new Promise((r) => setTimeout(r, this.inviteTimeoutMs));
      this.emit({ type: "call_state", callId, phase: "failed", detail: "SIP_TIMEOUT" });
      throw new Error("SIP_TIMEOUT: no response from registrar/proxy");
    }

    if (this.inviteScript.failWith) {
      this.emit({ type: "call_state", callId, phase: "failed", detail: this.inviteScript.failWith });
      throw new Error(this.inviteScript.failWith);
    }

    for (const step of this.inviteScript.responses) {
      if (step.delayMs) await new Promise((r) => setTimeout(r, step.delayMs));
      this.emit({ type: "response", callId, code: step.code, reason: step.reason });
      this.emit({ type: "call_state", callId, phase: step.phase, detail: `${step.code} ${step.reason}` });
    }
  }

  async bye(callId: string): Promise<void> {
    this.byes.push(callId);
    this.emit({ type: "call_state", callId, phase: "ended" });
  }
}
