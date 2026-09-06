/** Default call-recording retention (single source of truth for API + UI copy). */
export const DEFAULT_RECORDING_RETENTION_DAYS = 90;

export function computeRetainedUntil(
  from: Date = new Date(),
  days: number = DEFAULT_RECORDING_RETENTION_DAYS,
): Date {
  const d = new Date(from.getTime());
  d.setUTCDate(d.getUTCDate() + Math.max(1, Math.floor(days)));
  return d;
}

/** Cutoff: recordings created before this with null retainedUntil are expired. */
export function retentionCutoff(
  now: Date = new Date(),
  days: number = DEFAULT_RECORDING_RETENTION_DAYS,
): Date {
  const d = new Date(now.getTime());
  d.setUTCDate(d.getUTCDate() - Math.max(1, Math.floor(days)));
  return d;
}

export function isRecordingExpired(
  row: { retainedUntil: Date | null; createdAt: Date },
  now: Date = new Date(),
  days: number = DEFAULT_RECORDING_RETENTION_DAYS,
): boolean {
  if (row.retainedUntil) return row.retainedUntil.getTime() < now.getTime();
  return row.createdAt.getTime() < retentionCutoff(now, days).getTime();
}
