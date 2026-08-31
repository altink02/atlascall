import { describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { sealSecret, unsealSecret } from "./secret-crypto.js";

function sealV1(value: string, pepper: string): string {
  const iv = randomBytes(8).toString("hex");
  const mac = createHash("sha256")
    .update(pepper)
    .update(iv)
    .update(value)
    .digest("hex")
    .slice(0, 16);
  const payload = Buffer.from(value, "utf8").toString("base64url");
  return `v1.${iv}.${mac}.${payload}`;
}

describe("secret-crypto", () => {
  const pepper = "test-pepper-at-least-32-characters-long";

  it("round-trips v2 AES-GCM secrets", () => {
    const plain = "super-secret-api-key-12345";
    const sealed = sealSecret(plain, pepper);
    expect(sealed.startsWith("v2.")).toBe(true);
    expect(unsealSecret(sealed, pepper)).toBe(plain);
  });

  it("reads legacy v1 sealed secrets", () => {
    const plain = "legacy-key-value";
    const sealed = sealV1(plain, pepper);
    expect(unsealSecret(sealed, pepper)).toBe(plain);
  });

  it("rejects tampered v2 ciphertext", () => {
    const sealed = sealSecret("x", pepper);
    const parts = sealed.split(".");
    parts[3] = "AAAA";
    expect(() => unsealSecret(parts.join("."), pepper)).toThrow();
  });
});
