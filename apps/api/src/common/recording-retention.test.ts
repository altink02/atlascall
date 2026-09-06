import { describe, expect, it } from "vitest";
import {
  DEFAULT_RECORDING_RETENTION_DAYS,
  computeRetainedUntil,
  isRecordingExpired,
  retentionCutoff,
} from "./recording-retention.js";

describe("recording-retention", () => {
  it("defaults to 90 days", () => {
    expect(DEFAULT_RECORDING_RETENTION_DAYS).toBe(90);
    const from = new Date("2026-01-01T00:00:00.000Z");
    expect(computeRetainedUntil(from).toISOString()).toBe("2026-04-01T00:00:00.000Z");
  });

  it("detects expiry from retainedUntil or createdAt fallback", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");
    expect(
      isRecordingExpired(
        { retainedUntil: new Date("2026-05-01T00:00:00.000Z"), createdAt: now },
        now,
      ),
    ).toBe(true);
    expect(
      isRecordingExpired(
        { retainedUntil: new Date("2026-07-01T00:00:00.000Z"), createdAt: now },
        now,
      ),
    ).toBe(false);
    const old = retentionCutoff(now);
    expect(
      isRecordingExpired({ retainedUntil: null, createdAt: new Date(old.getTime() - 1000) }, now),
    ).toBe(true);
  });
});
