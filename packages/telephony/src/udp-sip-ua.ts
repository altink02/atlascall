import * as crypto from "node:crypto";
import { createRequire } from "node:module";
import type { SipProviderConfig, SipUaClient, SipUaEvent } from "./sip-types.js";
import { safeSipLogMessage } from "./sip-types.js";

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

type DigestChallenge = {
  realm: string;
  nonce: string;
  qop?: string | undefined;
  opaque?: string | undefined;
  algorithm?: string | undefined;
};

function parseDigest(header: string | Record<string, unknown>): DigestChallenge | null {
  if (header && typeof header === "object") {
    const scheme = String(header.scheme ?? header.Scheme ?? "Digest");
    if (!/^Digest$/i.test(scheme)) return null;
    const realm = String(header.realm ?? header.Realm ?? "");
    const nonce = String(header.nonce ?? header.Nonce ?? "");
    if (!realm || !nonce) return null;
    const qop = header.qop ?? header.Qop;
    const opaque = header.opaque ?? header.Opaque;
    const algorithm = header.algorithm ?? header.Algorithm;
    return {
      realm,
      nonce,
      qop: qop != null ? String(qop) : undefined,
      opaque: opaque != null ? String(opaque) : undefined,
      algorithm: algorithm != null ? String(algorithm) : undefined,
    };
  }

  const text = String(header ?? "").trim();
  if (!text) return null;
  // Some stacks omit the leading "Digest" token or use single quotes.
  const normalized = /^Digest\s+/i.test(text) ? text : `Digest ${text}`;
  const realm =
    /realm="([^"]+)"/i.exec(normalized)?.[1] ?? /realm='([^']+)'/i.exec(normalized)?.[1];
  const nonce =
    /nonce="([^"]+)"/i.exec(normalized)?.[1] ?? /nonce='([^']+)'/i.exec(normalized)?.[1];
  if (!realm || !nonce) return null;
  return {
    realm,
    nonce,
    qop: /qop="([^"]+)"/i.exec(normalized)?.[1] ?? /qop=([^,\s]+)/i.exec(normalized)?.[1],
    opaque: /opaque="([^"]+)"/i.exec(normalized)?.[1],
    algorithm: /algorithm=([^,\s]+)/i.exec(normalized)?.[1],
  };
}

/** SIP Digest (RFC 2617 / RFC 3261) mandates MD5 for response digests — not used for password storage. */
function md5(value: string): string {
  return crypto.createHash("md5").update(value).digest("hex");
}

function buildDigestAuth(
  method: string,
  uri: string,
  username: string,
  password: string,
  challenge: DigestChallenge,
  ncCounter: number,
): string {
  const cnonce = crypto.randomBytes(8).toString("hex");
  const nc = ncCounter.toString(16).padStart(8, "0");
  const ha1 = md5(`${username}:${challenge.realm}:${password}`);
  const ha2 = md5(`${method}:${uri}`);
  const response = challenge.qop
    ? md5(`${ha1}:${challenge.nonce}:${nc}:${cnonce}:${challenge.qop}:${ha2}`)
    : md5(`${ha1}:${challenge.nonce}:${ha2}`);

  const parts = [
    `Digest username="${username}"`,
    `realm="${challenge.realm}"`,
    `nonce="${challenge.nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`,
  ];
  if (challenge.algorithm) parts.push(`algorithm=${challenge.algorithm}`);
  if (challenge.opaque) parts.push(`opaque="${challenge.opaque}"`);
  if (challenge.qop) {
    parts.push(`qop=${challenge.qop}`);
    parts.push(`nc=${nc}`);
    parts.push(`cnonce="${cnonce}"`);
  }
  return parts.join(", ");
}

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
    console.info(`[sip:commpeak] ${safeSipLogMessage(msg)}`);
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
    return this.config.inviteTimeoutMs ?? 30_000;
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

  private sendAsync(request: SipRequest, timeoutMs?: number): Promise<SipRequest> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("SIP_TIMEOUT: no response from registrar/proxy"));
      }, timeoutMs ?? this.inviteTimeoutMs());

      sip.send(request, (response: SipRequest) => {
        clearTimeout(timer);
        resolve(response);
      });
    });
  }

  private async withDigest(
    method: string,
    buildRequest: (
      auth?: { header: "authorization" | "proxy-authorization"; value: string },
      cseq?: number,
    ) => SipRequest,
    timeoutMs?: number,
  ): Promise<SipRequest> {
    let cseq = 1;
    let response = await this.sendAsync(buildRequest(undefined, cseq), timeoutMs);
    const status = Number((response as { status?: number }).status ?? 0);
    if (status !== 401 && status !== 407) return response;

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

    const provisional = buildRequest(undefined, cseq);
    const uri =
      typeof provisional.uri === "string"
        ? provisional.uri
        : sipUri(this.config.username, this.config.domain);
    const authValue = buildDigestAuth(
      method,
      uri,
      this.config.username,
      this.config.password,
      challenge,
      this.nc++,
    );
    const authHeader: "authorization" | "proxy-authorization" =
      status === 407 ? "proxy-authorization" : "authorization";
    cseq += 1;
    response = await this.sendAsync(
      buildRequest({ header: authHeader, value: authValue }, cseq),
      timeoutMs,
    );
    return response;
  }

  async register(): Promise<void> {
    if (!this.started) await this.start();
    const transport = this.transportLabel();
    const registrar = this.usesTcp()
      ? `sip:${this.config.domain}:${this.config.port};transport=tcp`
      : `sip:${this.config.domain}:${this.config.port}`;
    const fromTag = crypto.randomBytes(6).toString("hex");
    const callId = crypto.randomBytes(8).toString("hex");
    const branch = `z9hG4bK${crypto.randomBytes(6).toString("hex")}`;

    this.log(`REGISTER → ${this.config.domain}:${this.config.port} (${transport})`);

    const build = (
      auth?: { header: "authorization" | "proxy-authorization"; value: string },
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

  async invite(destination: string, callId: string): Promise<void> {
    if (!this.started) await this.start();
    const user = destination.replace(/^\+/, "");
    const requestUri = this.usesTcp()
      ? `sip:${user}@${this.config.domain}:${this.config.port};transport=tcp`
      : `sip:${user}@${this.config.domain}:${this.config.port}`;
    const fromTag = crypto.randomBytes(6).toString("hex");
    const branch = `z9hG4bK${crypto.randomBytes(6).toString("hex")}`;
    this.dialogs.set(callId, { fromTag, destination, branch });

    this.log(`INVITE → ${destination} (${this.transportLabel()})`);
    this.emit({ type: "invite_sent", callId, destination });
    this.emit({ type: "call_state", callId, phase: "initiating" });

    const sdp = [
      "v=0",
      `o=- ${Date.now()} ${Date.now()} IN IP4 127.0.0.1`,
      "s=ChezRelaisAK",
      "c=IN IP4 127.0.0.1",
      "t=0 0",
      "m=audio 4000 RTP/AVP 0 8 101",
      "a=rtpmap:0 PCMU/8000",
      "a=rtpmap:8 PCMA/8000",
      "a=rtpmap:101 telephone-event/8000",
      "a=sendrecv",
    ].join("\r\n");

    const build = (
      auth?: { header: "authorization" | "proxy-authorization"; value: string },
      cseq = 1,
    ): SipRequest => ({
      method: "INVITE",
      uri: requestUri,
      version: "2.0",
      headers: {
        to: { uri: `sip:${user}@${this.config.domain}` },
        from: {
          uri: sipUri(this.config.username, this.config.domain),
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
        ...(auth ? { [auth.header]: auth.value } : {}),
      },
      content: sdp,
    });

    try {
      const response = await this.withDigest("INVITE", build);
      const status = Number((response as { status?: number }).status ?? 0);
      const reason = String((response as { reason?: string }).reason ?? "");
      this.log(`INVITE response ${status} ${reason}`);
      this.emit({ type: "response", callId, code: status, reason });

      const to = (response.headers as { to?: { params?: { tag?: string } } })?.to;
      if (to?.params?.tag) {
        const d = this.dialogs.get(callId);
        if (d) d.toTag = to.params.tag;
      }

      if (status >= 100 && status < 200) {
        this.emit({ type: "call_state", callId, phase: "ringing", detail: `${status} ${reason}` });
      }
      if (status >= 200 && status < 300) {
        this.emit({ type: "call_state", callId, phase: "answered", detail: `${status} ${reason}` });
        // ACK is handled by sip stack for non-2xx; for 200 we should ACK — sip helper:
        try {
          sip.send({
            method: "ACK",
            uri: requestUri,
            headers: {
              to: (response.headers as { to?: unknown }).to,
              from: (response.headers as { from?: unknown }).from,
              "call-id": callId,
              cseq: { method: "ACK", seq: 1 },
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
          detail: `${status} ${reason}`,
        });
      }
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      this.emit({ type: "call_state", callId, phase: "failed", detail });
      throw e instanceof Error ? e : new Error(detail);
    }
  }

  async bye(callId: string): Promise<void> {
    const dialog = this.dialogs.get(callId);
    if (!dialog) return;
    const user = dialog.destination.replace(/^\+/, "");
    const requestUri = `sip:${user}@${this.config.domain}:${this.config.port}`;
    this.log(`BYE callId=${callId}`);
    try {
      await this.sendAsync({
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
      });
    } finally {
      this.emit({ type: "call_state", callId, phase: "ended" });
      this.dialogs.delete(callId);
    }
  }
}
