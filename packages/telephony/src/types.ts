export type TelephonyHealth = {
  status: "healthy" | "degraded" | "unhealthy" | "unknown";
  checkedAt: string;
  details?: string;
};

export type AgentPresence =
  | "offline"
  | "available"
  | "ringing"
  | "on_call"
  | "after_call_work"
  | "break"
  | "training"
  | "paused";

export type CallOutcome =
  | "ringing"
  | "answered"
  | "busy"
  | "no_answer"
  | "failed"
  | "hangup"
  | "transferred";

export type PlaceCallInput = {
  /** Idempotency key — same key must not create duplicate calls */
  idempotencyKey: string;
  callId: string;
  leadId: string;
  campaignId: string;
  agentId: string;
  /** E.164 */
  toNumber: string;
  fromNumber: string;
};

export type PlaceCallResult = {
  callId: string;
  providerCallId: string;
  status: CallOutcome;
};

export interface TelephonyProvider {
  readonly name: string;
  connect(options?: { strict?: boolean }): Promise<void>;
  disconnect(): Promise<void>;
  healthCheck(): Promise<TelephonyHealth>;
  placeCall(input: PlaceCallInput): Promise<PlaceCallResult>;
  hangupCall(providerCallId: string): Promise<void>;
  getCallStatus(providerCallId: string): Promise<CallOutcome>;
}

export type SimulatedOutcome = Exclude<CallOutcome, "ringing">;
