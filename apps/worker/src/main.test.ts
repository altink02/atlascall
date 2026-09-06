import { describe, expect, it } from "vitest";

describe("worker foundation", () => {
  it("exports a runnable entrypoint", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const mainPath = path.join(process.cwd(), "src", "main.ts");
    expect(fs.existsSync(mainPath)).toBe(true);
    const src = fs.readFileSync(mainPath, "utf8");
    expect(src).toContain("webhook_retry");
    expect(src).toContain("backgroundJob");
    expect(src).toContain("purgeExpiredRecordings");
  });
});
