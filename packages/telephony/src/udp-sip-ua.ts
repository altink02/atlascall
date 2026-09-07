import * as crypto from "node:crypto";
import { createRequire } from "node:module";
import {
  normalizeSipCallerId,
  safeSipLogMessage,
  type InviteOptions,
  type SipProviderConfig,
  type SipUaClient,
  type SipUaEvent,
} from "./sip-types.js";
import { buildDigestAuth, parseDigest } from "./sip-digest.js";

const require = createRequire(import.meta.url);
const sip = require("sip") as {
  start: (options: Record<string, unknown>, handler: (request: SipRequest) => void) => void;
  stop: () => void;
  send: (message: SipRequest, callback?: (response: SipRequest) => void) => void;
  makeResponse: (request: SipRequest, status: number, reason: string) => SipRequest;
};

type SipRequest = Record<string, unknown> & {
  method?: string;
  uri?: string | { scheme?: string; user?: string; host?: string; port?: number };
  headers?: Record<string, unknown>;
  version?: string;
  content?: string;
};

function sipUri(user: string, domain: string): string {
  return `sip:${user}@${domain}`;
}

/**
 * UDP SIP user-agent for CommPeak trunks (REGISTER + INVITE + BYE).
 * Uses the battle-tested `sip` stack — we do not hand-roll the wire protocol.
 */
export class UdpSipUaClient implements SipUaClient {
  private started = false;
  private handlers: Array<(event: SipUaEvent) => void> = [];
  private nc = 1;
  private localContact = "";
  private readonly dialogs = new Map<
    string,
    { toTag?: string; fromTag: string; destination: string; branch: string }
  >();

  constructor(private readonly config: SipProviderConfig) {}

  onEvent(handler: (event: SipUaEvent) => void): void {
    this.handlers.push(handler);
  }

  private emit(event: SipUaEvent): void {
    for (const h of this.handlers) {
      try {
        h(event);
      } catch {
        /* ignore listener errors */
      }
    }
  }

  private log(msg: string): void {
    const tag = (this.config.provider || "sip").trim().toLowerCase() || "sip";
    console.info(`[sip:${tag}] ${safeSipLogMessage(msg)}`);
  }

  private usesTcp(): boolean {
    return this.config.transport === "tcp" || this.config.transport === "tls";
  }

  private transportLabel(): string {
    return this.usesTcp() ? "tcp" : "udp";
  }

  private registerTimeoutMs(): number {
    return this.config.registerTimeoutMs ?? 10_000;
  }

  private inviteTimeoutMs(): number {
    // Real PSTN ring time — do not stop at first 100 Trying.
    return this.config.inviteTimeoutMs ?? 60_000;
  }

  async start(): Promise<void> {
    if (this.started) return;
    await new Promise<void>((resolve, reject) => {
      try {
        const tcp = this.usesTcp();
        // sip@0.0.6 does `options.port || 5060` — port 0 is falsy and binds 5060,
        // which crashes Render with EADDRINUSE. Always use a high ephemeral port.
        const envPort = Number(process.env.SIP_LOCAL_PORT);
        const localPort =
          Number.isFinite(envPort) && envPort > 0
            ? envPort
            : 15060 + Math.floor(Math.random() * 2000);
        sip.start(
          {
            port: localPort,
            udp: !tcp,
            tcp,
            logger: {
              error: (e: unknown) => {
                const msg = e instanceof Error ? e.message : String(e);
                this.log(`stack error: ${msg}`);
                if (/EADDRINUSE/i.test(msg)) {
                  reject(new Error(`SIP_BIND_FAILED: local port ${localPort} in use — set SIP_LOCAL_PORT`));
                }
              },
            },
          },
          (request: SipRequest) => {
            // Inbound requests (OPTIONS/BYE) — reply 200 to keep trunk happy.
            if (request.method === "OPTIONS" || request.method === "BYE") {
              sip.send(sip.makeResponse(request, 200, "OK"));
            }
          },
        );
        this.started = true;
        this.localContact = sipUri(this.config.username, this.config.domain);
        this.log(`UA started transport=${this.transportLabel()} localPort=${localPort}`);
        resolve();
      } catch (e) {
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    });
  }

  async stop(): Promise<void> {
    if (!this.started) return;
    try {
      sip.stop();
    } catch {
      /* already stopped */
    }
    this.started = false;
  }

  /**
   * Wait for a final SIP response (>=200). Provisional 1xx (100/180/183)
   * must not resolve — otherwise INVITE sticks forever after "100 Trying".
   */
  private sendUntilFinal(
    request: SipRequest,
    timeoutMs?: number,
    onProvisional?: (response: SipRequest) => void,
  ): Promise<SipRequest> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("SIP_TIMEOUT: no final response from registrar/proxy"));
      }, timeoutMs ?? this.inviteTimeoutMs());

      sip.send(request, (response: SipRequest) => {
        const status = Number((response as { status?: number }).status ?? 0);
        if (status >= 100 && status < 200) {
          onProvisional?.(response);
          return;
        }
        clearTimeout(timer);
        resolve(response);
      });
    });
  }

  private async withDigest(
    method: string,
    buildRequest: (
      auth?: { header: "authorization" | "proxy-authorization"; value: unknown },
      cseq?: number,
    ) => SipRequest,
    timeoutMs?: number,
    onProvisional?: (response: SipRequest) => void,
  ): Promise<SipRequest> {
    let cseq = 1;
    let response = await this.sendUntilFinal(
      buildRequest(undefined, cseq),
      timeoutMs,
      onProvisional,
    );
    const status = Number((response as { status?: number }).status ?? 0);
    if (status !== 401 && status !== 407) return response;

    // INVITE non-2xx finals require ACK before the authenticated re-INVITE.
    if (method === "INVITE") {
      this.ackChallenge(response, buildRequest(undefined, cseq));
    }

    const headers = (response.headers ?? {}) as Record<string, unknown>;
    const www =
      headers["www-authenticate"] ??
      headers["WWW-Authenticate"] ??
      headers["proxy-authenticate"] ??
      headers["Proxy-Authenticate"];
    const header = Array.isArray(www) ? www[0] : www;
    if (!header) {
      throw new Error(`SIP_AUTH_FAILED: ${status} without digest challenge`);
    }
    const challenge = parseDigest(header as string | Record<string, unknown>);
    if (!challenge) {
      const preview =
        typeof header === "string"
          ? header.slice(0, 80)
          : JSON.stringify(header).slice(0, 80);
      throw new Error(`SIP_AUTH_FAILED: could not parse digest challenge (${preview})`);
    }

    this.log(
      `digest challenge realm=${challenge.realm} qop=${challenge.qop ?? "none"} alg=${challenge.algorithm ?? "MD5"}`,
    );
    const provisional = buildRequest(undefined, cseq);
    // Digest uri MUST match Request-URI (including transport param when present).
    const digestUri =
      typeof provisional.uri === "string"
        ? provisional.uri
        : sipUri(this.config.username, this.config.domain);
    const { headerObject, headerString } = buildDigestAuth(
      method,
      digestUri,
      this.config.username,
      this.config.password,
      challenge,
      this.nc++,
    );
    const authHeader: "authorization" | "proxy-authorization" =
      status === 407 ? "proxy-authorization" : "authorization";
    cseq += 1;
    // sip.js stringifier expects authorization as an array of auth objects.
    response = await this.sendUntilFinal(
      buildRequest({ header: authHeader, value: [headerObject] }, cseq),
      timeoutMs,
      onProvisional,
    );
    void headerString;
    return response;
  }

  /** ACK a non-2xx INVITE final (401/407/4xx/5xx) so the dialog can re-INVITE. */
  private ackChallenge(challengeResponse: SipRequest, originalInvite: SipRequest): void {
    try {
      const reqHeaders = (originalInvite.headers ?? {}) as Record<string, unknown>;
      const resHeaders = (challengeResponse.headers ?? {}) as Record<string, unknown>;
      const uri = originalInvite.uri;
      if (!uri) return;
      sip.send({
        method: "ACK",
        uri,
        headers: {
          to: resHeaders.to ?? reqHeaders.to,
          from: reqHeaders.from,
          "call-id": reqHeaders["call-id"],
          cseq: {
            method: "ACK",
            seq: Number((reqHeaders.cseq as { seq?: number } | undefined)?.seq ?? 1),
          },
          via: reqHeaders.via,
          "max-forwards": 70,
        },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.log(`ACK after challenge failed: ${msg}`);
    }
  }

  async register(): Promise<void> {
    if (!this.started) await this.start();
    const transport = this.transportLabel();
    // Include transport=tcp so sip.js opens TCP; digest uri matches Request-URI.
    const registrar = this.usesTcp()
      ? `sip:${this.config.domain};transport=tcp`
      : `sip:${this.config.domain}`;
    const fromTag = crypto.randomBytes(6).toString("hex");
    const callId = crypto.randomBytes(8).toString("hex");
    const branch = `z9hG4bK${crypto.randomBytes(6).toString("hex")}`;

    this.log(`REGISTER → ${this.config.domain}:${this.config.port} (${transport}) user=${this.config.username}`);

    const build = (
      auth?: { header: "authorization" | "proxy-authorization"; value: unknown },
      cseq = 1,
    ): SipRequest => ({
      method: "REGISTER",
      uri: registrar,
      headers: {
        to: { uri: sipUri(this.config.username, this.config.domain) },
        from: {
          uri: sipUri(this.config.username, this.config.domain),
          params: { tag: fromTag },
        },
        "call-id": callId,
        cseq: { method: "REGISTER", seq: cseq },
        contact: [{ uri: this.localContact }],
        via: [
          {
            version: "2.0",
            protocol: this.usesTcp() ? "TCP" : "UDP",
            host: "127.0.0.1",
            params: {
              branch: cseq === 1 ? branch : `z9hG4bK${crypto.randomBytes(6).toString("hex")}`,
              rport: undefined,
            },
          },
        ],
        "max-forwards": 70,
        "user-agent": "ChezRelaisAK-SIP/1.0",
        expires: 300,
        ...(auth ? { [auth.header]: auth.value } : {}),
      },
    });

    try {
      const response = await this.withDigest("REGISTER", build, this.registerTimeoutMs());
      const status = Number((response as { status?: number }).status ?? 0);
      this.log(`REGISTER response ${status}`);
      if (status >= 200 && status < 300) {
        this.emit({ type: "registered" });
        return;
      }
      const reason = String((response as { reason?: string }).reason ?? "register failed");
      this.emit({ type: "registration_failed", reason, code: status });
      throw new Error(`SIP_REGISTER_FAILED: ${status} ${reason}`);
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      this.emit({ type: "registration_failed", reason });
      throw e instanceof Error ? e : new Error(reason);
    }
  }

  async invite(destination: string, callId: string, options?: InviteOptions): Promise<void> {
    if (!this.started) await this.start();
    const dialUser = this.dialUser(destination);
    const requestUri = this.usesTcp()
      ? `sip:${dialUser}@${this.config.domain}:${this.config.port};transport=tcp`
      : `sip:${dialUser}@${this.config.domain}:${this.config.port}`;
    const toUri = `sip:${dialUser}@${this.config.domain}`;
    const fromTag = crypto.randomBytes(6).toString("hex");
    const branch = `z9hG4bK${crypto.randomBytes(6).toString("hex")}`;
    this.dialogs.set(callId, { fromTag, destination, branch });

    this.log(`INVITE → ${destination} dial=${dialUser} (${this.transportLabel()})`);
    this.emit({ type: "invite_sent", callId, destination });
    this.emit({ type: "call_state", callId, phase: "initiating" });

    // Avoid 127.0.0.1 in SDP — many trunks (incl. CommPeak) reject it with 503.
    const mediaHost = await this.resolveMediaHost();
    const sdp = [
      "v=0",
      `o=- ${Date.now()} ${Date.now()} IN IP4 ${mediaHost}`,
      "s=ChezRelaisAK",
      `c=IN IP4 ${mediaHost}`,
      "t=0 0",
      "m=audio 10000 RTP/AVP 0 8 101",
      "a=rtpmap:0 PCMU/8000",
      "a=rtpmap:8 PCMA/8000",
      "a=rtpmap:101 telephone-event/8000",
      "a=sendrecv",
    ].join("\r\n");

    // Prefer per-call CLI (integrations / dialer / agent), then trunk config / env.
    // Never put destination in From (From=To often → CommPeak 503).
    let callerId =
      normalizeSipCallerId(options?.callerId, this.config.username) ??
      this.outboundCallerId();
    const destNorm = destination.replace(/[\s()-]/g, "");
    const destE164 = destNorm.startsWith("+") ? destNorm : `+${destNorm.replace(/\D/g, "")}`;
    if (callerId && callerId === destE164) {
      this.log(`refusing From=To CLI ${callerId}; using SIP username From`);
      callerId = null;
    }
    const identityHeaders: Record<string, unknown> = {};
    // CommPeak Allowed Caller IDs inspect From — put E.164 digits there when we have a real CLI.
    const fromUser = callerId ? callerId.replace(/^\+/, "") : this.config.username;
    if (callerId) {
      const cliUser = callerId.replace(/^\+/, "");
      identityHeaders["p-asserted-identity"] = `<sip:${cliUser}@${this.config.domain}>`;
      identityHeaders["remote-party-id"] =
        `"CLI" <sip:${cliUser}@${this.config.domain}>;party=calling;screen=yes;privacy=off`;
    }

    const build = (
      auth?: { header: "authorization" | "proxy-authorization"; value: unknown },
      cseq = 1,
    ): SipRequest => ({
      method: "INVITE",
      uri: requestUri,
      version: "2.0",
      headers: {
        to: { uri: toUri },
        from: {
          uri: sipUri(fromUser, this.config.domain),
          params: { tag: fromTag },
        },
        "call-id": callId,
        cseq: { method: "INVITE", seq: cseq },
        contact: [{ uri: this.localContact }],
        via: [
          {
            version: "2.0",
            protocol: this.usesTcp() ? "TCP" : "UDP",
            host: "127.0.0.1",
            params: {
              branch: cseq === 1 ? branch : `z9hG4bK${crypto.randomBytes(6).toString("hex")}`,
              rport: undefined,
            },
          },
        ],
        "max-forwards": 70,
        "user-agent": "ChezRelaisAK-SIP/1.0",
        "content-type": "application/sdp",
        allow: "INVITE, ACK, CANCEL, BYE, OPTIONS",
        ...identityHeaders,
        ...(auth ? { [auth.header]: auth.value } : {}),
      },
      content: sdp,
    });

    const onProvisional = (provisional: SipRequest) => {
      const code = Number((provisional as { status?: number }).status ?? 0);
      const reason = String((provisional as { reason?: string }).reason ?? "");
      this.log(`INVITE provisional ${code} ${reason}`);
      this.emit({ type: "response", callId, code, reason });
      const to = (provisional.headers as { to?: { params?: { tag?: string } } })?.to;
      if (to?.params?.tag) {
        const d = this.dialogs.get(callId);
        if (d) d.toTag = to.params.tag;
      }
      this.emit({
        type: "call_state",
        callId,
        phase: "ringing",
        detail: `${code} ${reason}`.trim(),
      });
    };

    try {
      const response = await this.withDigest(
        "INVITE",
        build,
        this.inviteTimeoutMs(),
        onProvisional,
      );
      const status = Number((response as { status?: number }).status ?? 0);
      const reason = String((response as { reason?: string }).reason ?? "");
      const warn = this.responseExtra(response);
      this.log(`INVITE final ${status} ${reason}${warn ? ` ${warn}` : ""}`);
      this.emit({ type: "response", callId, code: status, reason: `${reason}${warn ? ` ${warn}` : ""}` });

      const to = (response.headers as { to?: { params?: { tag?: string } } })?.to;
      if (to?.params?.tag) {
        const d = this.dialogs.get(callId);
        if (d) d.toTag = to.params.tag;
      }

      if (status >= 200 && status < 300) {
        this.emit({ type: "call_state", callId, phase: "answered", detail: `${status} ${reason}` });
        try {
          sip.send({
            method: "ACK",
            uri: requestUri,
            headers: {
              to: (response.headers as { to?: unknown }).to,
              from: (response.headers as { from?: unknown }).from,
              "call-id": callId,
              cseq: {
                method: "ACK",
                seq: Number((response.headers as { cseq?: { seq?: number } })?.cseq?.seq ?? 1),
              },
              via: (response.headers as { via?: unknown }).via,
              "max-forwards": 70,
            },
          });
        } catch {
          /* best-effort ACK */
        }
      } else if (status >= 300) {
        this.emit({
          type: "call_state",
          callId,
          phase: "failed",
          detail: `${status} ${reason}${warn ? ` ${warn}` : ""}`.trim(),
        });
      }
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      this.emit({ type: "call_state", callId, phase: "failed", detail });
      throw e instanceof Error ? e : new Error(detail);
    }
  }

  /** Dial string for Request-URI / To — optional tech prefix + format. */
  private dialUser(destination: string): string {
    const tech = (process.env.SIP_TECH_PREFIX ?? "").trim();
    const format = (process.env.SIP_DIAL_FORMAT ?? "digits").trim().toLowerCase();
    const digits = destination.replace(/^\+/, "");
    let user: string;
    if (format === "e164" || format === "plus") {
      user = destination.startsWith("+") ? destination : `+${digits}`;
    } else if (format === "00") {
      user = `00${digits}`;
    } else {
      // Default: bare international digits (common for CommPeak SIP accounts).
      user = digits;
    }
    return tech ? `${tech}${user.replace(/^\+/, "").replace(/^00/, "")}` : user;
  }

  private async resolveMediaHost(): Promise<string> {
    const forced = (process.env.SIP_MEDIA_IP ?? "").trim();
    if (forced && /^\d{1,3}(\.\d{1,3}){3}$/.test(forced)) return forced;
    try {
      const { lookup } = await import("node:dns/promises");
      const r = await lookup(this.config.domain, { family: 4 });
      if (r?.address) return r.address;
    } catch {
      /* fall through */
    }
    return "203.0.113.10";
  }

  private outboundCallerId(): string | null {
    return normalizeSipCallerId(
      this.config.callerId ?? process.env.SIP_CALLER_ID,
      this.config.username,
    );
  }

  private responseExtra(response: SipRequest): string {
    const headers = (response.headers ?? {}) as Record<string, unknown>;
    const parts: string[] = [];
    for (const key of Object.keys(headers)) {
      if (!/^(warning|reason|x-rate|x-commpeak|commpeak)/i.test(key)) continue;
      const v = headers[key];
      if (!v) continue;
      const s = typeof v === "string" ? v : JSON.stringify(v);
      if (s && s !== '""') parts.push(`${key}=${s.slice(0, 200)}`);
    }
    // Do not dump full SIP headers — they drown the useful Q.850 / x-rate signals.
    return parts.join(" ");
  }

  async bye(callId: string): Promise<void> {
    const dialog = this.dialogs.get(callId);
    if (!dialog) return;
    const user = this.dialUser(dialog.destination);
    const requestUri = `sip:${user}@${this.config.domain}:${this.config.port}`;
    this.log(`BYE callId=${callId}`);
    try {
      await this.sendUntilFinal({
        method: "BYE",
        uri: requestUri,
        headers: {
          to: {
            uri: `sip:${user}@${this.config.domain}`,
            ...(dialog.toTag ? { params: { tag: dialog.toTag } } : {}),
          },
          from: {
            uri: sipUri(this.config.username, this.config.domain),
            params: { tag: dialog.fromTag },
          },
          "call-id": callId,
          cseq: { method: "BYE", seq: 2 },
          via: [
            {
              version: "2.0",
              protocol: this.usesTcp() ? "TCP" : "UDP",
              host: "127.0.0.1",
              params: { branch: `z9hG4bK${crypto.randomBytes(6).toString("hex")}` },
            },
          ],
          "max-forwards": 70,
        },
      }, 10_000);
    } finally {
      this.emit({ type: "call_state", callId, phase: "ended" });
      this.dialogs.delete(callId);
    }
  }
}
