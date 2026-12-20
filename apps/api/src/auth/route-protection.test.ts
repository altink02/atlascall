import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Security invariant tests.
 *
 * Authentication used to be opt-in per controller (`@UseGuards(JwtAuthGuard)`),
 * so a new controller that forgot the decorator was silently public. The API
 * now registers JwtAuthGuard as a global APP_GUARD, and the only unauthenticated
 * routes are the ones explicitly marked `@Public()`.
 *
 * These tests fail if the global guard is removed, or if a new public route is
 * added without updating the reviewed allow-list below.
 */

const SRC = resolve(import.meta.dirname, "..");

/** Routes allowed to answer without a JWT/API key. Keep this list reviewed. */
const PUBLIC_ROUTES = [
  "auth/auth.controller.ts#forgotPassword",
  "auth/auth.controller.ts#login",
  "auth/auth.controller.ts#refresh",
  "auth/auth.controller.ts#register",
  "auth/auth.controller.ts#resetPassword",
  "billing/billing.webhook.controller.ts#stripeWebhook",
  "health/health.controller.ts#getHealth",
  "health/health.controller.ts#live",
  "health/health.controller.ts#liveRoot",
  "health/health.controller.ts#ready",
  "platform-settings/platform-settings.controller.ts#authStatus",
  "recordings/recordings.controller.ts#stream",
  "telephony/telephony.webhook.controller.ts#handle",
  "telephony/telephony.webhook.controller.ts#outboundTwiml",
  "telephony/telephony.webhook.controller.ts#twilioStatus",
];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith(".controller.ts")) out.push(full);
  }
  return out;
}

function publicRoutes(): string[] {
  const found: string[] = [];
  for (const file of walk(SRC)) {
    const lines = readFileSync(file, "utf8").split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]?.trim() !== "@Public()") continue;
      for (let j = i + 1; j < Math.min(i + 12, lines.length); j++) {
        // Class methods are indented two spaces; decorators start with '@'.
        const match = lines[j]?.match(/^ {2}(?:async\s+)?([A-Za-z0-9_]+)\s*\(/);
        if (match) {
          found.push(`${relative(SRC, file).split("\\").join("/")}#${match[1]}`);
          break;
        }
      }
    }
  }
  return found.sort();
}

describe("route protection", () => {
  it("registers JwtAuthGuard globally, so new routes deny by default", () => {
    const appModule = readFileSync(join(SRC, "app.module.ts"), "utf8");
    expect(appModule).toMatch(/APP_GUARD,\s*useClass:\s*JwtAuthGuard/);
    expect(appModule).toMatch(/import \{ JwtAuthGuard \} from '\.\/auth\/jwt-auth\.guard\.js'/);
  });

  it("only exposes the reviewed public routes", () => {
    expect(publicRoutes()).toEqual([...PUBLIC_ROUTES].sort());
  });

  it("keeps login, register and refresh reachable without a token", () => {
    const source = readFileSync(join(SRC, "auth/auth.controller.ts"), "utf8");
    for (const route of ["login", "register", "refresh"]) {
      const pattern = new RegExp(`@Public\\(\\)\\s*\\n\\s*@(?:Post|Get)\\('${route}'\\)`);
      expect(source, `${route} must stay @Public() or users cannot authenticate`).toMatch(pattern);
    }
  });

  it("never marks session/tenant routes public", () => {
    const source = readFileSync(join(SRC, "auth/auth.controller.ts"), "utf8");
    for (const route of ["logout", "me", "change-password"]) {
      const pattern = new RegExp(`@Public\\(\\)\\s*\\n\\s*@(?:Post|Get|Patch)\\('${route}'\\)`);
      expect(source).not.toMatch(pattern);
    }
  });

  it("verifies Twilio webhook signatures before mutating call state", () => {
    const source = readFileSync(join(SRC, "telephony/telephony.webhook.controller.ts"), "utf8");
    expect(source).toMatch(/assertTwilioSignature\(request, signature, body\)/);
    expect(source).toMatch(/assertTwilioSignature\(request, twilioSignature, body\)/);
  });

  it("requires a shared secret on generic carrier webhooks", () => {
    const source = readFileSync(join(SRC, "telephony/telephony.webhook.controller.ts"), "utf8");
    expect(source).toMatch(/verifyTelephonySecret\(secretHeader\)/);
  });
});
