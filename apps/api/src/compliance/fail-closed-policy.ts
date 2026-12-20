/**
 * `COMPLIANCE_FAIL_CLOSED` is documented in `.env.example`, `render.yaml` and
 * the deployment docs, but no code path read it: the outbound gate
 * (`PreDialGateService`) is unconditionally fail-closed, which is the desired
 * behaviour and cannot be relaxed per tenant.
 *
 * A safety-looking flag that silently does nothing is worse than no flag: an
 * operator reading `COMPLIANCE_FAIL_CLOSED=false` could believe unknown
 * eligibility is allowed to dial. This module makes the contract explicit —
 * production refuses to start with a value the gate cannot honour, and an
 * invalid value is rejected everywhere.
 */
export function assertFailClosedPolicy(env: NodeJS.ProcessEnv = process.env): void {
  const raw = (env.COMPLIANCE_FAIL_CLOSED ?? "").trim().toLowerCase();
  if (!raw) return;

  if (raw !== "true" && raw !== "false") {
    throw new Error(
      `COMPLIANCE_FAIL_CLOSED must be "true" or "false" (received "${raw}")`,
    );
  }

  if (env.NODE_ENV === "production" && raw === "false") {
    throw new Error(
      "COMPLIANCE_FAIL_CLOSED=false is not supported: unknown eligibility must never dial. " +
        "The outbound gate is always fail-closed — remove the flag or set it to true.",
    );
  }
}
