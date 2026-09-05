/** Shared campaign schedule / dial-mode helpers (server-enforced). */

export function withinCallingHours(
  start: string,
  end: string,
  now = new Date(),
  tz = "Europe/Paris",
): boolean {
  try {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
    const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
    const current = `${hour}:${minute}`;
    return current >= start && current <= end;
  } catch {
    return true;
  }
}

/** Normalize mon/Mon/monday → mon for comparison with stored workingDays. */
export function normalizeWeekdayToken(day: string): string {
  return day.trim().slice(0, 3).toLowerCase();
}

export function isWorkingDay(
  workingDays: string[],
  now = new Date(),
  tz = "Europe/Paris",
): boolean {
  if (!workingDays.length) return true;
  const day = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(now);
  const current = normalizeWeekdayToken(day);
  const allowed = workingDays.map(normalizeWeekdayToken);
  return allowed.includes(current);
}

/** Predictive is not implemented in the telephony stack — never accept it. */
export const SUPPORTED_DIAL_MODES = ["manual", "preview", "progressive"] as const;
export type SupportedDialMode = (typeof SUPPORTED_DIAL_MODES)[number];

export function assertSupportedDialMode(mode: string): asserts mode is SupportedDialMode {
  if (!(SUPPORTED_DIAL_MODES as readonly string[]).includes(mode)) {
    throw new Error(
      `Dial mode "${mode}" is not supported. Use manual, preview, or progressive.`,
    );
  }
}
