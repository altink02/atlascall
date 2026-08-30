/** Quick callback chips (OpenTeleCRM pattern). */

export type CallbackQuickChip = '1h' | '3h' | 'tomorrow_10am' | 'custom';

const MS_PER_HOUR = 3_600_000;

/** Tomorrow 10:00 Europe/Paris (CET/CEST via Intl). */
export function tomorrowTenAmParis(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string): number => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const tomorrow = new Date(Date.UTC(get('year'), get('month') - 1, get('day') + 1, 8, 0, 0));
  return tomorrow;
}

export function resolveCallbackDue(
  quickChip: string | undefined,
  customDueAt?: string,
  now = new Date(),
): Date | null {
  switch (quickChip) {
    case '1h':
      return new Date(now.getTime() + MS_PER_HOUR);
    case '3h':
      return new Date(now.getTime() + 3 * MS_PER_HOUR);
    case 'tomorrow_10am':
      return tomorrowTenAmParis(now);
    case 'custom': {
      if (!customDueAt) return null;
      const d = new Date(customDueAt);
      if (Number.isNaN(d.getTime())) return null;
      return d;
    }
    default:
      return null;
  }
}
