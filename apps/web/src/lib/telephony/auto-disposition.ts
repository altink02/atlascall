/** Map telephony terminal status → wrap-up disposition when the callee never answered. */
export function dispositionForUnansweredStatus(
  status: string,
): "busy" | "no_answer" | null {
  const s = status.trim().toLowerCase();
  if (s === "busy") return "busy";
  if (
    s === "no_answer" ||
    s === "failed" ||
    s === "cancelled" ||
    s === "ended" ||
    s === "completed"
  ) {
    return "no_answer";
  }
  return null;
}

export function isAnsweredTelephonyStatus(status: string): boolean {
  const s = status.trim().toLowerCase();
  return s === "answered" || s === "connected" || s === "in-progress" || s === "in_progress";
}
