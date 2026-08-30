import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_MODE_COOKIE } from "@/auth/session-config";

export type SipClientConfig = {
  configured: boolean;
  wsUrl?: string;
  domain?: string;
  username?: string;
  password?: string;
  callerId?: string;
  uri?: string;
};

/** Agent-only SIP credentials (Open Cold Dialer pattern). Never expose without auth. */
export async function GET() {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  if (mode !== "real") {
    return NextResponse.json({
      success: true,
      data: { configured: false } satisfies SipClientConfig,
    });
  }

  const wsUrl = process.env.SIP_WS_URL ?? process.env.NEXT_PUBLIC_SIP_WS_URL ?? "";
  const domain = process.env.SIP_DOMAIN ?? "";
  const username = process.env.SIP_USERNAME ?? "";
  const password = process.env.SIP_PASSWORD ?? "";
  const callerId = process.env.SIP_CALLER_ID ?? username;

  const configured = Boolean(wsUrl && domain && username && password);

  const data: SipClientConfig = configured
    ? {
        configured: true,
        wsUrl,
        domain,
        username,
        password,
        callerId,
        uri: `sip:${username}@${domain}`,
      }
    : { configured: false };

  return NextResponse.json({ success: true, data });
}
