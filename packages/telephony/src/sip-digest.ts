import * as crypto from "node:crypto";

export type DigestChallenge = {
  realm: string;
  nonce: string;
  qop?: string | undefined;
  opaque?: string | undefined;
  algorithm?: string | undefined;
};

/** sip.js keeps surrounding quotes on auth header field values — strip them for hashing. */
export function unquoteDigestValue(value: unknown): string {
  const s = String(value ?? "").trim();
  if (s.length >= 2) {
    const a = s[0];
    const b = s[s.length - 1];
    if ((a === '"' && b === '"') || (a === "'" && b === "'")) {
      return s.slice(1, -1).replace(/\\"/g, '"');
    }
  }
  return s;
}

function quoteDigestValue(value: string): string {
  return `"${value.replace(/"/g, '\\"')}"`;
}

/** Prefer qop=auth when the challenge lists several options. */
export function pickDigestQop(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const parts = raw
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.includes("auth")) return "auth";
  return parts[0];
}

export function parseDigest(header: string | Record<string, unknown>): DigestChallenge | null {
  if (header && typeof header === "object") {
    const scheme = unquoteDigestValue(header.scheme ?? header.Scheme ?? "Digest");
    if (!/^Digest$/i.test(scheme)) return null;
    const realm = unquoteDigestValue(header.realm ?? header.Realm ?? "");
    const nonce = unquoteDigestValue(header.nonce ?? header.Nonce ?? "");
    if (!realm || !nonce) return null;
    const qopRaw = header.qop ?? header.Qop;
    const opaque = header.opaque ?? header.Opaque;
    const algorithm = header.algorithm ?? header.Algorithm;
    return {
      realm,
      nonce,
      qop: pickDigestQop(qopRaw != null ? unquoteDigestValue(qopRaw) : undefined),
      opaque: opaque != null ? unquoteDigestValue(opaque) : undefined,
      algorithm: algorithm != null ? unquoteDigestValue(algorithm) : undefined,
    };
  }

  const text = String(header ?? "").trim();
  if (!text) return null;
  const normalized = /^Digest\s+/i.test(text) ? text : `Digest ${text}`;
  const realm =
    /realm="([^"]+)"/i.exec(normalized)?.[1] ?? /realm='([^']+)'/i.exec(normalized)?.[1];
  const nonce =
    /nonce="([^"]+)"/i.exec(normalized)?.[1] ?? /nonce='([^']+)'/i.exec(normalized)?.[1];
  if (!realm || !nonce) return null;
  const qopRaw =
    /qop="([^"]+)"/i.exec(normalized)?.[1] ?? /qop=([^,\s]+)/i.exec(normalized)?.[1];
  return {
    realm,
    nonce,
    qop: pickDigestQop(qopRaw),
    opaque: /opaque="([^"]+)"/i.exec(normalized)?.[1],
    algorithm: /algorithm=([^,\s]+)/i.exec(normalized)?.[1],
  };
}

/** SIP Digest (RFC 2617 / RFC 3261) — MD5 for challenge response only, not password storage. */
function md5(value: string): string {
  return crypto.createHash("md5").update(value).digest("hex");
}

export type DigestAuthHeader = {
  scheme: "Digest";
  username: string;
  realm: string;
  nonce: string;
  uri: string;
  response: string;
  algorithm?: string;
  opaque?: string;
  qop?: string;
  nc?: string;
  cnonce?: string;
};

/**
 * Build a sip.js-compatible Authorization object (quoted field values).
 * Also returns the wire string for stacks that accept a raw header string.
 */
export function buildDigestAuth(
  method: string,
  uri: string,
  username: string,
  password: string,
  challenge: DigestChallenge,
  ncCounter: number,
  fixedCnonce?: string,
): { headerObject: DigestAuthHeader; headerString: string } {
  const cnonce = fixedCnonce ?? crypto.randomBytes(8).toString("hex");
  const nc = ncCounter.toString(16).padStart(8, "0");
  const algorithm = (challenge.algorithm ?? "MD5").toUpperCase();
  const qop = challenge.qop;

  let ha1 = md5(`${username}:${challenge.realm}:${password}`);
  if (algorithm === "MD5-SESS") {
    ha1 = md5(`${ha1}:${challenge.nonce}:${cnonce}`);
  }
  const ha2 = md5(`${method}:${uri}`);
  const response = qop
    ? md5(`${ha1}:${challenge.nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${challenge.nonce}:${ha2}`);

  const headerObject: DigestAuthHeader = {
    scheme: "Digest",
    username: quoteDigestValue(username),
    realm: quoteDigestValue(challenge.realm),
    nonce: quoteDigestValue(challenge.nonce),
    uri: quoteDigestValue(uri),
    response: quoteDigestValue(response),
  };
  if (challenge.algorithm) headerObject.algorithm = challenge.algorithm;
  if (challenge.opaque) headerObject.opaque = quoteDigestValue(challenge.opaque);
  if (qop) {
    headerObject.qop = qop;
    headerObject.nc = nc;
    headerObject.cnonce = quoteDigestValue(cnonce);
  }

  const parts = [
    `Digest username=${headerObject.username}`,
    `realm=${headerObject.realm}`,
    `nonce=${headerObject.nonce}`,
    `uri=${headerObject.uri}`,
    `response=${headerObject.response}`,
  ];
  if (headerObject.algorithm) parts.push(`algorithm=${headerObject.algorithm}`);
  if (headerObject.opaque) parts.push(`opaque=${headerObject.opaque}`);
  if (qop) {
    parts.push(`qop=${qop}`);
    parts.push(`nc=${nc}`);
    parts.push(`cnonce=${headerObject.cnonce}`);
  }

  return { headerObject, headerString: parts.join(", ") };
}
