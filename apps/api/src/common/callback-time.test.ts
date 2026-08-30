import { describe, expect, it } from 'vitest';
import { resolveCallbackDue } from './callback-time.js';

describe('resolveCallbackDue', () => {
  const now = new Date('2026-08-31T12:00:00.000Z');

  it('resolves 1h', () => {
    const d = resolveCallbackDue('1h', undefined, now);
    expect(d?.getTime()).toBe(now.getTime() + 3_600_000);
  });

  it('resolves custom ISO', () => {
    const d = resolveCallbackDue('custom', '2026-09-01T09:00:00.000Z', now);
    expect(d?.toISOString()).toBe('2026-09-01T09:00:00.000Z');
  });

  it('returns null for unknown chip', () => {
    expect(resolveCallbackDue('never', undefined, now)).toBeNull();
  });
});
