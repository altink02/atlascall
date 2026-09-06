/** Seed data for interactive product demo (no live telephony). */

export type DemoLead = {
  id: string;
  name: string;
  company: string;
  phone: string;
  status: string;
  attempts: number;
};

export type DemoCampaign = {
  id: string;
  name: string;
  mode: "manual" | "preview" | "progressive" | "autodial";
  state: "draft" | "running" | "paused" | "testing";
  leads: number;
  answered: number;
  dialerNumber: string;
};

export const DEMO_LEADS: DemoLead[] = [
  {
    id: "lead_1",
    name: "Camille Dupont",
    company: "Nord Soft",
    phone: "+33611000001",
    status: "new",
    attempts: 0,
  },
  {
    id: "lead_2",
    name: "Jonas Berg",
    company: "Alpine Retail",
    phone: "+33611000002",
    status: "callback",
    attempts: 1,
  },
  {
    id: "lead_3",
    name: "Elena Krasniqi",
    company: "Balkan Trade",
    phone: "+33611000003",
    status: "interested",
    attempts: 2,
  },
  {
    id: "lead_4",
    name: "Marc Petit",
    company: "Seine Logistics",
    phone: "+33611000004",
    status: "no_answer",
    attempts: 3,
  },
  {
    id: "lead_5",
    name: "Sara Hoxha",
    company: "Adriatic Foods",
    phone: "+33611000005",
    status: "new",
    attempts: 0,
  },
];

export const DEMO_CAMPAIGNS: DemoCampaign[] = [
  {
    id: "camp_demo_auto",
    name: "Demo Autodialer — FR Growth",
    mode: "autodial",
    state: "testing",
    leads: DEMO_LEADS.length,
    answered: 12,
    dialerNumber: "+33184990042",
  },
  {
    id: "camp_demo_preview",
    name: "Demo Preview Sales",
    mode: "preview",
    state: "paused",
    leads: 40,
    answered: 8,
    dialerNumber: "+33184990042",
  },
];

export const DEMO_AGENTS = [
  { id: "ag_1", name: "A. Demo", status: "available", callsToday: 14 },
  { id: "ag_2", name: "B. Demo", status: "on_call", callsToday: 9 },
  { id: "ag_3", name: "C. Demo", status: "break", callsToday: 11 },
];

export type DemoRecording = {
  id: string;
  callId: string;
  when: string;
  agentName: string;
  leadName: string;
  campaignName: string;
  durationSec: number;
  retainedUntil: string;
  /** Silent demo WAV data-URI — proves player wiring without carrier audio */
  playUrl: string;
  /** LIVE: false when metadata exists but file missing */
  hasAudio?: boolean;
  audioStatus?: "available" | "UNAVAILABLE";
};

/** Minimal valid silent WAV (44-byte header + tiny PCM) as data URI for demo player. */
const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export const DEMO_RECORDINGS: DemoRecording[] = [
  {
    id: "rec_1",
    callId: "call_demo_1",
    when: "2026-08-27T09:14:00Z",
    agentName: "A. Demo",
    leadName: "Camille Dupont",
    campaignName: "Demo Autodialer — FR Growth",
    durationSec: 42,
    retainedUntil: "2027-08-27",
    playUrl: SILENT_WAV,
  },
  {
    id: "rec_2",
    callId: "call_demo_2",
    when: "2026-08-27T10:02:00Z",
    agentName: "B. Demo",
    leadName: "Sara Hoxha",
    campaignName: "Demo Preview Sales",
    durationSec: 78,
    retainedUntil: "2027-08-27",
    playUrl: SILENT_WAV,
  },
  {
    id: "rec_3",
    callId: "call_demo_3",
    when: "2026-08-26T16:41:00Z",
    agentName: "A. Demo",
    leadName: "Elena Krasniqi",
    campaignName: "Demo Autodialer — FR Growth",
    durationSec: 195,
    retainedUntil: "2027-08-26",
    playUrl: SILENT_WAV,
  },
  {
    id: "rec_4",
    callId: "call_demo_4",
    when: "2026-08-26T11:20:00Z",
    agentName: "C. Demo",
    leadName: "Jonas Berg",
    campaignName: "Demo Preview Sales",
    durationSec: 61,
    retainedUntil: "2027-08-26",
    playUrl: SILENT_WAV,
  },
];

export type DemoUser = {
  id: string;
  name: string;
  email: string;
  role: "TENANT_ADMIN" | "SUPERVISOR" | "AGENT" | "VIEWER";
  status: "active" | "invited";
};

export const DEMO_BILLING_STATUS = {
  plan: "growth" as string | null,
  stripeConfigured: false,
  telephonyConfigured: false,
  telephonyProvider: "mock",
};

export type DemoDid = {
  id: string;
  e164: string;
  country: string;
  kind: string;
  regionLabel?: string;
  status: string;
  organizationId?: string;
  monthlyPriceCents: number;
  provider: string;
  demoPaid?: boolean;
  label?: string;
};

export const DEMO_NUMBERS_ASSIGNED: DemoDid[] = [
  {
    id: "did_demo_paid_test",
    e164: "+33184990042",
    country: "FR",
    kind: "geographic",
    regionLabel: "Île-de-France",
    status: "assigned",
    organizationId: "org_demo",
    monthlyPriceCents: 0,
    provider: "mock",
    demoPaid: true,
    label: "Demo paid test number",
  },
];

export const DEMO_NUMBERS_CATALOG: DemoDid[] = [
  ...DEMO_NUMBERS_ASSIGNED,
  {
    id: "did_demo_avail_1",
    e164: "+33184990051",
    country: "FR",
    kind: "geographic",
    regionLabel: "Paris",
    status: "available",
    monthlyPriceCents: 900,
    provider: "mock",
  },
  {
    id: "did_demo_avail_2",
    e164: "+33184990052",
    country: "FR",
    kind: "geographic",
    regionLabel: "Lyon",
    status: "available",
    monthlyPriceCents: 900,
    provider: "mock",
  },
];

export const DEMO_NUMBERS_PROVIDERS = [
  {
    id: "mock",
    name: "Mock (demo)",
    enabled: true,
    status: "ready",
    adapterImplemented: true,
    active: true,
    detail: "Demo catalog — connect Twilio/Telnyx for live numbers",
  },
];

export const DEMO_USERS: DemoUser[] = [
  {
    id: "u_1",
    name: "Marie Admin",
    email: "marie@demo-paris.example",
    role: "TENANT_ADMIN",
    status: "active",
  },
  {
    id: "u_2",
    name: "Luc Supervisor",
    email: "luc@demo-paris.example",
    role: "SUPERVISOR",
    status: "active",
  },
  {
    id: "u_3",
    name: "A. Demo",
    email: "agent.a@demo-paris.example",
    role: "AGENT",
    status: "active",
  },
  {
    id: "u_4",
    name: "B. Demo",
    email: "agent.b@demo-paris.example",
    role: "AGENT",
    status: "invited",
  },
];
