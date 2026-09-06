/** Build an operator-facing dial error from API / BFF payloads. */

type DiagnosticLike = {
  message?: string;
  operatorAction?: string;
};

type PayloadLike = {
  detail?: string | null;
  diagnostic?: DiagnosticLike | null;
  error?: {
    message?: string;
    diagnostic?: DiagnosticLike | null;
  } | string | null;
  data?: {
    detail?: string | null;
    diagnostic?: DiagnosticLike | null;
    status?: string;
  } | null;
};

export function formatDialError(payload: unknown, fallback: string): string {
  const json = (payload && typeof payload === "object" ? payload : null) as PayloadLike | null;
  const diagnostic =
    json?.data?.diagnostic ??
    json?.diagnostic ??
    (json?.error && typeof json.error === "object" ? json.error.diagnostic : null) ??
    null;
  const message =
    (diagnostic?.message && String(diagnostic.message).trim()) ||
    (typeof json?.data?.detail === "string" && json.data.detail.trim()) ||
    (typeof json?.detail === "string" && json.detail.trim()) ||
    (json?.error && typeof json.error === "object" && json.error.message
      ? String(json.error.message).trim()
      : "") ||
    (typeof json?.error === "string" ? json.error.trim() : "") ||
    fallback;
  const action =
    diagnostic?.operatorAction && String(diagnostic.operatorAction).trim()
      ? String(diagnostic.operatorAction).trim()
      : "";
  if (action && !message.includes(action)) {
    return `${message} — ${action}`;
  }
  return message || fallback;
}
