import { describe, expect, it } from "vitest";
import { DEFAULT_RECORDING_RETENTION_DAYS } from "./recording-purge.js";

describe("recording-purge", () => {
  it("uses 90-day default retention", () => {
    expect(DEFAULT_RECORDING_RETENTION_DAYS).toBe(90);
  });
});
