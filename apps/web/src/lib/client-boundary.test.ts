import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Server/client boundary guard.
 *
 * `docs/AI_HANDOFF.md` records a regression where a server-only dictionary
 * loader (`cookies()`-based) was imported into a `"use client"` component and
 * broke the build at runtime. Importing server-only modules into client
 * components is only caught by `next build`, which needs a full production
 * bundle; this test catches it in milliseconds.
 */
const SRC = resolve(import.meta.dirname, "..");

/** Modules that read request state (cookies/headers) or server env. */
const SERVER_ONLY = [
  "@/i18n/get-dictionary",
  "@/auth/get-auth-context",
  "next/headers",
  "@/lib/api-base",
];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "node_modules" || entry.startsWith(".")) continue;
      walk(full, out);
    } else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) {
      if (!entry.endsWith(".test.ts") && !entry.endsWith(".test.tsx")) out.push(full);
    }
  }
  return out;
}

function isClientComponent(source: string): boolean {
  // The directive must be the first statement, possibly after comments.
  const firstStatement = source
    .replace(/^(\s*\/\*[\s\S]*?\*\/|\s*\/\/.*\n|\s*\n)*/g, "")
    .trimStart();
  return /^["']use client["']/.test(firstStatement);
}

describe("server/client boundary", () => {
  it("never imports server-only modules from a client component", () => {
    const violations: string[] = [];

    for (const file of walk(SRC)) {
      const source = readFileSync(file, "utf8");
      if (!isClientComponent(source)) continue;
      // `import type` is erased at compile time, so it cannot pull server code
      // (and `server-only`) into the client bundle.
      const runtimeSource = source.replace(/^\s*import\s+type\b[\s\S]*?from\s+["'][^"']+["'];?/gm, "");
      for (const moduleName of SERVER_ONLY) {
        if (new RegExp(`from\\s+["']${moduleName.replace(/[/@]/g, "\\$&")}["']`).test(runtimeSource)) {
          violations.push(`${relative(SRC, file)} imports ${moduleName}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps the dictionary loader server-side only", () => {
    const loader = readFileSync(join(SRC, "i18n/get-dictionary.ts"), "utf8");
    // If the loader ever loses its server dependency it becomes safe to import
    // from client components, and this guard can be relaxed deliberately.
    expect(loader).toMatch(/cookies|headers|server-only/);
  });
});
