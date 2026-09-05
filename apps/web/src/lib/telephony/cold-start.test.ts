import { describe, expect, it } from "vitest";
import { shouldRetryEmptyUpstream, shouldRetryUpstreamFailure } from "./cold-start";

describe("shouldRetryEmptyUpstream", () => {
  it("retries a fast empty 502 (cold start)", () => {
    expect(
      shouldRetryEmptyUpstream({ status: 502, elapsedMs: 800, body: "" }),
    ).toBe(true);
  });

  it("does not retry after a long empty 5xx (SIP/proxy timeout)", () => {
    expect(
      shouldRetryEmptyUpstream({ status: 502, elapsedMs: 30_000, body: "" }),
    ).toBe(false);
  });

  it("does not retry when the body has an error payload", () => {
    expect(
      shouldRetryEmptyUpstream({
        status: 500,
        elapsedMs: 200,
        body: '{"error":{"message":"SIP failed"}}',
      }),
    ).toBe(false);
  });
});

describe("shouldRetryUpstreamFailure", () => {
  it("retries a connection reset", () => {
    expect(
      shouldRetryUpstreamFailure({ timedOut: false, elapsedMs: 50, timeoutMs: 55_000 }),
    ).toBe(true);
  });

  it("does not retry a full-duration abort", () => {
    expect(
      shouldRetryUpstreamFailure({ timedOut: true, elapsedMs: 55_000, timeoutMs: 55_000 }),
    ).toBe(false);
  });
});
