import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_MODE_COOKIE } from "@/auth/session-config";
import {
  buildSipClientConfig,
  type SipClientConfig,
} from "@/lib/telephony/sip-config";

export type { SipClientConfig };

/** Agent SIP credentials for the browser softphone. Never expose without a real session cookie. */
export async function GET() {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const data = buildSipClientConfig(mode, process.env);
  return NextResponse.json({ success: true, data });
}
