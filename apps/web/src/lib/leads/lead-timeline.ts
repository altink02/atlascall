export type LeadTimelineKind = "call" | "callback" | "note" | "sale";

export type LeadTimelineItem = {
  id: string;
  kind: LeadTimelineKind;
  at: string;
  title: string;
  detail?: string;
  meta?: string;
};

type HistoryPayload = {
  calls?: Array<Record<string, unknown>>;
  callbacks?: Array<Record<string, unknown>>;
  notes?: Array<Record<string, unknown>>;
  sales?: Array<Record<string, unknown>>;
};

function asIso(value: unknown, fallback = new Date(0).toISOString()): string {
  if (typeof value === "string" && value) return value;
  if (value instanceof Date) return value.toISOString();
  return fallback;
}

/** Merge lead history buckets into one chronological timeline (newest first). */
export function mergeLeadTimeline(data: HistoryPayload | null | undefined): LeadTimelineItem[] {
  if (!data) return [];
  const items: LeadTimelineItem[] = [];

  for (const c of data.calls ?? []) {
    const durationSec = Number(c.durationSec ?? 0);
    const disposition = String(c.disposition ?? c.status ?? "call");
    const detail = c.notes ? String(c.notes) : undefined;
    const meta = durationSec > 0 ? `${Math.floor(durationSec / 60)}m ${durationSec % 60}s` : undefined;
    items.push({
      id: `call:${String(c.id)}`,
      kind: "call",
      at: asIso(c.startedAt ?? c.answeredAt ?? c.createdAt),
      title: disposition,
      ...(detail ? { detail } : {}),
      ...(meta ? { meta } : {}),
    });
  }

  for (const cb of data.callbacks ?? []) {
    const detail = cb.reason
      ? String(cb.reason)
      : cb.notes
        ? String(cb.notes)
        : undefined;
    items.push({
      id: `callback:${String(cb.id)}`,
      kind: "callback",
      at: asIso(cb.scheduledAt ?? cb.createdAt),
      title: `Callback · ${String(cb.status ?? "scheduled")}`,
      ...(detail ? { detail } : {}),
    });
  }

  for (const n of data.notes ?? []) {
    const detail = n.body ? String(n.body) : n.note ? String(n.note) : undefined;
    items.push({
      id: `note:${String(n.id)}`,
      kind: "note",
      at: asIso(n.createdAt),
      title: n.authorName ? `Note · ${String(n.authorName)}` : "Note",
      ...(detail ? { detail } : {}),
    });
  }

  for (const s of data.sales ?? []) {
    const amount =
      typeof s.amountCents === "number"
        ? `€${(s.amountCents / 100).toFixed(2)}`
        : s.amount != null
          ? String(s.amount)
          : null;
    const detail = s.stage ? String(s.stage) : s.status ? String(s.status) : undefined;
    items.push({
      id: `sale:${String(s.id)}`,
      kind: "sale",
      at: asIso(s.createdAt),
      title: amount ? `Sale · ${amount}` : "Sale",
      ...(detail ? { detail } : {}),
    });
  }

  return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
