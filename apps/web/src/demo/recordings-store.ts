import type { DemoRecording } from "./seed";
import { DEMO_RECORDINGS } from "./seed";

const STORAGE_NS = ["atlascall", "demo", "recordings"].join("_");

const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function loadDemoRecordings(): DemoRecording[] {
  if (typeof window === "undefined") return [...DEMO_RECORDINGS];
  try {
    const raw = window.localStorage.getItem(STORAGE_NS);
    if (!raw) return [...DEMO_RECORDINGS];
    const parsed = JSON.parse(raw) as DemoRecording[];
    if (!Array.isArray(parsed)) return [...DEMO_RECORDINGS];
    const ids = new Set(parsed.map((r) => r.id));
    return [...parsed, ...DEMO_RECORDINGS.filter((r) => !ids.has(r.id))];
  } catch {
    return [...DEMO_RECORDINGS];
  }
}

export function appendDemoRecording(
  partial: Omit<DemoRecording, "id" | "playUrl" | "retainedUntil" | "when"> & {
    when?: string;
    durationSec?: number;
  },
): DemoRecording {
  const rec: DemoRecording = {
    id: `rec_${Date.now()}`,
    callId: partial.callId,
    when: partial.when ?? new Date().toISOString(),
    agentName: partial.agentName,
    leadName: partial.leadName,
    campaignName: partial.campaignName,
    durationSec: partial.durationSec ?? 45,
    retainedUntil: new Date(Date.now() + 365 * 24 * 3600 * 1000)
      .toISOString()
      .slice(0, 10),
    playUrl: SILENT_WAV,
  };
  if (typeof window !== "undefined") {
    const existing = loadDemoRecordings().filter((r) => r.id !== rec.id);
    window.localStorage.setItem(STORAGE_NS, JSON.stringify([rec, ...existing]));
  }
  return rec;
}
