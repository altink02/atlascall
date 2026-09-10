import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../../data");
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "lead-research.db");
export const sqlite = new DatabaseSync(dbPath);

sqlite.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  phone_raw TEXT,
  phone_normalized TEXT,
  phone_country TEXT DEFAULT 'FR',
  phone_number_type TEXT,
  phone_national_prefix TEXT,
  phone_number_category TEXT,
  phone_prefix_metadata TEXT,
  phone_valid INTEGER,
  address TEXT,
  postal_code TEXT,
  commune TEXT,
  insee_commune_code TEXT,
  department_code TEXT,
  department_name TEXT,
  region TEXT,
  service_zone TEXT,
  latitude REAL,
  longitude REAL,
  geo_source TEXT,
  homeowner_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  ownership_source TEXT,
  ownership_evidence TEXT,
  ownership_confidence REAL,
  ownership_verified_at TEXT,
  residence_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  residence_source TEXT,
  residence_evidence TEXT,
  residence_confidence REAL,
  residence_verified_at TEXT,
  source_type TEXT NOT NULL DEFAULT 'CSV',
  source_provider TEXT,
  external_lead_id TEXT,
  original_source TEXT,
  source_url TEXT,
  imported_at TEXT,
  last_verified_at TEXT,
  found_at TEXT,
  last_seen_at TEXT,
  discovery_query TEXT,
  discovery_channel TEXT,
  consent_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  consent_date TEXT,
  consent_source TEXT,
  consent_scope TEXT,
  consent_purpose TEXT,
  consent_evidence TEXT,
  consent_version TEXT,
  lead_type TEXT NOT NULL DEFAULT 'STANDARD',
  request_date TEXT,
  requested_service TEXT,
  request_evidence TEXT,
  callback_deadline TEXT,
  request_status TEXT,
  lead_score INTEGER DEFAULT 0,
  score_breakdown TEXT,
  score_version TEXT,
  scored_at TEXT,
  qualification_status TEXT NOT NULL DEFAULT 'NEW',
  contactability_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  rejection_reason TEXT,
  review_status TEXT NOT NULL DEFAULT 'PENDING',
  campaign TEXT,
  export_batch_id TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  research_notes TEXT,
  duplicate_of_id TEXT,
  duplicate_kind TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone_normalized);
CREATE INDEX IF NOT EXISTS idx_leads_dept ON leads(department_code);
CREATE INDEX IF NOT EXISTS idx_leads_qual ON leads(qualification_status);
CREATE INDEX IF NOT EXISTS idx_leads_consent ON leads(consent_status);
CREATE INDEX IF NOT EXISTS idx_leads_homeowner ON leads(homeowner_status);
CREATE INDEX IF NOT EXISTS idx_leads_review ON leads(review_status);
CREATE INDEX IF NOT EXISTS idx_leads_external ON leads(external_lead_id);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  lead_id TEXT,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'local',
  before_json TEXT,
  after_json TEXT,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS export_batches (
  id TEXT PRIMARY KEY,
  format TEXT NOT NULL,
  preset TEXT,
  filters_json TEXT,
  record_count INTEGER NOT NULL,
  actor TEXT NOT NULL DEFAULT 'local',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_views (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  filters_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discovery_runs (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  query TEXT NOT NULL,
  status TEXT NOT NULL,
  found_count INTEGER NOT NULL DEFAULT 0,
  created_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  mode TEXT,
  config_json TEXT,
  progress_json TEXT,
  last_checkpoint_at TEXT
);
`);

function ensureColumn(table: string, column: string, ddl: string) {
  const cols = sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

// Migrate existing DBs created before discovery fields existed.
ensureColumn("leads", "found_at", "found_at TEXT");
ensureColumn("leads", "last_seen_at", "last_seen_at TEXT");
ensureColumn("leads", "discovery_query", "discovery_query TEXT");
ensureColumn("leads", "discovery_channel", "discovery_channel TEXT");
ensureColumn("discovery_runs", "mode", "mode TEXT");
ensureColumn("discovery_runs", "config_json", "config_json TEXT");
ensureColumn("discovery_runs", "progress_json", "progress_json TEXT");
ensureColumn("discovery_runs", "last_checkpoint_at", "last_checkpoint_at TEXT");

sqlite.exec(`
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`);

// Indexes that depend on migrated columns must run after ensureColumn.
sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_leads_found ON leads(found_at);`);

// Stale in-flight runs become resumable after process crash.
try {
  sqlite
    .prepare(
      `UPDATE discovery_runs SET status='interrupted', error=COALESCE(error, 'process_restart') WHERE status='running'`,
    )
    .run();
} catch {
  /* ignore on first boot */
}

export type LeadRow = {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone_raw: string | null;
  phone_normalized: string | null;
  phone_country: string | null;
  phone_number_type: string | null;
  phone_national_prefix: string | null;
  phone_number_category: string | null;
  phone_prefix_metadata: string | null;
  phone_valid: number | null;
  address: string | null;
  postal_code: string | null;
  commune: string | null;
  insee_commune_code: string | null;
  department_code: string | null;
  department_name: string | null;
  region: string | null;
  service_zone: string | null;
  latitude: number | null;
  longitude: number | null;
  geo_source: string | null;
  homeowner_status: string;
  ownership_source: string | null;
  ownership_evidence: string | null;
  ownership_confidence: number | null;
  ownership_verified_at: string | null;
  residence_status: string;
  residence_source: string | null;
  residence_evidence: string | null;
  residence_confidence: number | null;
  residence_verified_at: string | null;
  source_type: string;
  source_provider: string | null;
  external_lead_id: string | null;
  original_source: string | null;
  source_url: string | null;
  imported_at: string | null;
  last_verified_at: string | null;
  found_at: string | null;
  last_seen_at: string | null;
  discovery_query: string | null;
  discovery_channel: string | null;
  consent_status: string;
  consent_date: string | null;
  consent_source: string | null;
  consent_scope: string | null;
  consent_purpose: string | null;
  consent_evidence: string | null;
  consent_version: string | null;
  lead_type: string;
  request_date: string | null;
  requested_service: string | null;
  request_evidence: string | null;
  callback_deadline: string | null;
  request_status: string | null;
  lead_score: number | null;
  score_breakdown: string | null;
  score_version: string | null;
  scored_at: string | null;
  qualification_status: string;
  contactability_status: string;
  rejection_reason: string | null;
  review_status: string;
  campaign: string | null;
  export_batch_id: string | null;
  tags: string;
  research_notes: string | null;
  duplicate_of_id: string | null;
  duplicate_kind: string | null;
  created_at: string;
  updated_at: string;
};

export type Lead = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  phoneRaw: string | null;
  phoneNormalized: string | null;
  phoneCountry: string | null;
  phoneNumberType: string | null;
  phoneNationalPrefix: string | null;
  phoneNumberCategory: string | null;
  phonePrefixMetadata: string | null;
  phoneValid: boolean | null;
  address: string | null;
  postalCode: string | null;
  commune: string | null;
  inseeCommuneCode: string | null;
  departmentCode: string | null;
  departmentName: string | null;
  region: string | null;
  serviceZone: string | null;
  latitude: number | null;
  longitude: number | null;
  geoSource: string | null;
  homeownerStatus: string;
  ownershipSource: string | null;
  ownershipEvidence: string | null;
  ownershipConfidence: number | null;
  ownershipVerifiedAt: string | null;
  residenceStatus: string;
  residenceSource: string | null;
  residenceEvidence: string | null;
  residenceConfidence: number | null;
  residenceVerifiedAt: string | null;
  sourceType: string;
  sourceProvider: string | null;
  externalLeadId: string | null;
  originalSource: string | null;
  sourceUrl: string | null;
  importedAt: string | null;
  lastVerifiedAt: string | null;
  foundAt: string | null;
  lastSeenAt: string | null;
  discoveryQuery: string | null;
  discoveryChannel: string | null;
  consentStatus: string;
  consentDate: string | null;
  consentSource: string | null;
  consentScope: string | null;
  consentPurpose: string | null;
  consentEvidence: string | null;
  consentVersion: string | null;
  leadType: string;
  requestDate: string | null;
  requestedService: string | null;
  requestEvidence: string | null;
  callbackDeadline: string | null;
  requestStatus: string | null;
  leadScore: number | null;
  scoreBreakdown: string | null;
  scoreVersion: string | null;
  scoredAt: string | null;
  qualificationStatus: string;
  contactabilityStatus: string;
  rejectionReason: string | null;
  reviewStatus: string;
  campaign: string | null;
  exportBatchId: string | null;
  tags: string;
  researchNotes: string | null;
  duplicateOfId: string | null;
  duplicateKind: string | null;
  createdAt: string;
  updatedAt: string;
};

export function mapLead(r: LeadRow): Lead {
  return {
    id: r.id,
    firstName: r.first_name,
    lastName: r.last_name,
    fullName: r.full_name,
    email: r.email,
    phoneRaw: r.phone_raw,
    phoneNormalized: r.phone_normalized,
    phoneCountry: r.phone_country,
    phoneNumberType: r.phone_number_type,
    phoneNationalPrefix: r.phone_national_prefix,
    phoneNumberCategory: r.phone_number_category,
    phonePrefixMetadata: r.phone_prefix_metadata,
    phoneValid: r.phone_valid == null ? null : Boolean(r.phone_valid),
    address: r.address,
    postalCode: r.postal_code,
    commune: r.commune,
    inseeCommuneCode: r.insee_commune_code,
    departmentCode: r.department_code,
    departmentName: r.department_name,
    region: r.region,
    serviceZone: r.service_zone,
    latitude: r.latitude,
    longitude: r.longitude,
    geoSource: r.geo_source,
    homeownerStatus: r.homeowner_status,
    ownershipSource: r.ownership_source,
    ownershipEvidence: r.ownership_evidence,
    ownershipConfidence: r.ownership_confidence,
    ownershipVerifiedAt: r.ownership_verified_at,
    residenceStatus: r.residence_status,
    residenceSource: r.residence_source,
    residenceEvidence: r.residence_evidence,
    residenceConfidence: r.residence_confidence,
    residenceVerifiedAt: r.residence_verified_at,
    sourceType: r.source_type,
    sourceProvider: r.source_provider,
    externalLeadId: r.external_lead_id,
    originalSource: r.original_source,
    sourceUrl: r.source_url,
    importedAt: r.imported_at,
    lastVerifiedAt: r.last_verified_at,
    foundAt: r.found_at ?? null,
    lastSeenAt: r.last_seen_at ?? null,
    discoveryQuery: r.discovery_query ?? null,
    discoveryChannel: r.discovery_channel ?? null,
    consentStatus: r.consent_status,
    consentDate: r.consent_date,
    consentSource: r.consent_source,
    consentScope: r.consent_scope,
    consentPurpose: r.consent_purpose,
    consentEvidence: r.consent_evidence,
    consentVersion: r.consent_version,
    leadType: r.lead_type,
    requestDate: r.request_date,
    requestedService: r.requested_service,
    requestEvidence: r.request_evidence,
    callbackDeadline: r.callback_deadline,
    requestStatus: r.request_status,
    leadScore: r.lead_score,
    scoreBreakdown: r.score_breakdown,
    scoreVersion: r.score_version,
    scoredAt: r.scored_at,
    qualificationStatus: r.qualification_status,
    contactabilityStatus: r.contactability_status,
    rejectionReason: r.rejection_reason,
    reviewStatus: r.review_status,
    campaign: r.campaign,
    exportBatchId: r.export_batch_id,
    tags: r.tags,
    researchNotes: r.research_notes,
    duplicateOfId: r.duplicate_of_id,
    duplicateKind: r.duplicate_kind,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
