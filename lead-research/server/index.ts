import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import Papa from "papaparse";
import { mapLead, sqlite, type Lead, type LeadRow } from "./db/client.js";
import {
  discoverEntreprises,
  discoverMultiQuery,
  discoverPeopleInDepartment,
  geocodeBan,
  BUSINESS_TRADE_PRESETS,
  type DiscoveredCandidate,
} from "./lib/discovery.js";
import { geographyFromDepartmentCode, geographyFromPostalCode, listKnownRegions } from "./lib/geography.js";
import { normalizeFrenchPhone } from "./lib/phone.js";
import { evaluateContactabilityAndQualification } from "./lib/qualify.js";
import { scoreLead } from "./lib/score.js";

const app = new Hono();
app.use("*", cors({ origin: ["http://127.0.0.1:5177", "http://localhost:5177"] }));

function nowIso() {
  return new Date().toISOString();
}

function audit(action: string, leadId: string | null, before?: unknown, after?: unknown, reason?: string) {
  sqlite
    .prepare(
      `INSERT INTO audit_events (id, lead_id, action, actor, before_json, after_json, reason, created_at)
       VALUES (?, ?, ?, 'local', ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      leadId,
      action,
      before ? JSON.stringify(before) : null,
      after ? JSON.stringify(after) : null,
      reason ?? null,
      nowIso(),
    );
}

type LeadDraft = Partial<Lead> & { id: string; createdAt: string; updatedAt: string };

function applyPhoneAndGeo(row: LeadDraft) {
  const phone = normalizeFrenchPhone(row.phoneRaw ?? row.phoneNormalized ?? null);
  row.phoneRaw = phone.raw;
  row.phoneNormalized = phone.normalized;
  row.phoneValid = phone.valid;
  row.phoneCountry = phone.country;
  row.phoneNumberType = phone.numberType;
  row.phoneNationalPrefix = phone.nationalPrefix;
  row.phoneNumberCategory = phone.numberCategory;
  row.phonePrefixMetadata = phone.prefixMetadata;

  if (row.postalCode) {
    const geo = geographyFromPostalCode(row.postalCode);
    row.postalCode = geo.postalCode;
    row.departmentCode = row.departmentCode || geo.departmentCode;
    row.departmentName = row.departmentName || geo.departmentName;
    row.region = row.region || geo.region;
    row.serviceZone = row.serviceZone || geo.serviceZone;
    row.geoSource = row.geoSource || geo.source;
  } else if (row.departmentCode) {
    const geo = geographyFromDepartmentCode(row.departmentCode);
    row.departmentName = row.departmentName || geo.departmentName;
    row.region = row.region || geo.region;
    row.serviceZone = row.serviceZone || geo.serviceZone;
    row.geoSource = row.geoSource || geo.source;
  }

  const first = row.firstName ?? "";
  const last = row.lastName ?? "";
  row.fullName = row.fullName || `${first} ${last}`.trim();

  const ts = nowIso();
  if (!row.foundAt) row.foundAt = ts;
  row.lastSeenAt = row.lastSeenAt || ts;

  const q = evaluateContactabilityAndQualification({
    homeownerStatus: row.homeownerStatus ?? "UNKNOWN",
    residenceStatus: row.residenceStatus ?? "UNKNOWN",
    consentStatus: row.consentStatus ?? "UNKNOWN",
    phoneValid: row.phoneValid ?? false,
  });
  row.contactabilityStatus = q.contactabilityStatus;

  const scored = scoreLead({
    homeownerStatus: row.homeownerStatus ?? "UNKNOWN",
    residenceStatus: row.residenceStatus ?? "UNKNOWN",
    consentStatus: row.consentStatus ?? "UNKNOWN",
    phoneValid: Boolean(row.phoneValid),
    hasAddress: Boolean(row.address && row.postalCode),
    leadType: row.leadType ?? "STANDARD",
    isDuplicate: Boolean(row.duplicateOfId),
  });
  row.leadScore = scored.score;
  row.scoreBreakdown = JSON.stringify(scored.breakdown);
  row.scoreVersion = scored.version;
  row.scoredAt = nowIso();
}

function insertLead(row: LeadDraft) {
  sqlite
    .prepare(
      `INSERT INTO leads (
      id, first_name, last_name, full_name, email,
      phone_raw, phone_normalized, phone_country, phone_number_type, phone_national_prefix,
      phone_number_category, phone_prefix_metadata, phone_valid,
      address, postal_code, commune, insee_commune_code, department_code, department_name,
      region, service_zone, latitude, longitude, geo_source,
      homeowner_status, ownership_source, ownership_evidence, ownership_confidence, ownership_verified_at,
      residence_status, residence_source, residence_evidence, residence_confidence, residence_verified_at,
      source_type, source_provider, external_lead_id, original_source, source_url, imported_at, last_verified_at,
      found_at, last_seen_at, discovery_query, discovery_channel,
      consent_status, consent_date, consent_source, consent_scope, consent_purpose, consent_evidence, consent_version,
      lead_type, request_date, requested_service, request_evidence, callback_deadline, request_status,
      lead_score, score_breakdown, score_version, scored_at,
      qualification_status, contactability_status, rejection_reason, review_status,
      campaign, export_batch_id, tags, research_notes, duplicate_of_id, duplicate_kind,
      created_at, updated_at
    ) VALUES (
      ?,?,?,?,?,
      ?,?,?,?,?,
      ?,?,?,
      ?,?,?,?,?,?,
      ?,?,?,?,?,
      ?,?,?,?,?,
      ?,?,?,?,?,
      ?,?,?,?,?,?,?,
      ?,?,?,?,
      ?,?,?,?,?,?,?,
      ?,?,?,?,?,?,
      ?,?,?,?,
      ?,?,?,?,
      ?,?,?,?,?,?,
      ?,?
    )`,
    )
    .run(
      row.id,
      row.firstName ?? "",
      row.lastName ?? "",
      row.fullName ?? "",
      row.email ?? null,
      row.phoneRaw ?? null,
      row.phoneNormalized ?? null,
      row.phoneCountry ?? "FR",
      row.phoneNumberType ?? null,
      row.phoneNationalPrefix ?? null,
      row.phoneNumberCategory ?? null,
      row.phonePrefixMetadata ?? null,
      row.phoneValid == null ? null : row.phoneValid ? 1 : 0,
      row.address ?? null,
      row.postalCode ?? null,
      row.commune ?? null,
      row.inseeCommuneCode ?? null,
      row.departmentCode ?? null,
      row.departmentName ?? null,
      row.region ?? null,
      row.serviceZone ?? null,
      row.latitude ?? null,
      row.longitude ?? null,
      row.geoSource ?? null,
      row.homeownerStatus ?? "UNKNOWN",
      row.ownershipSource ?? null,
      row.ownershipEvidence ?? null,
      row.ownershipConfidence ?? null,
      row.ownershipVerifiedAt ?? null,
      row.residenceStatus ?? "UNKNOWN",
      row.residenceSource ?? null,
      row.residenceEvidence ?? null,
      row.residenceConfidence ?? null,
      row.residenceVerifiedAt ?? null,
      row.sourceType ?? "CSV",
      row.sourceProvider ?? null,
      row.externalLeadId ?? null,
      row.originalSource ?? null,
      row.sourceUrl ?? null,
      row.importedAt ?? null,
      row.lastVerifiedAt ?? null,
      row.foundAt ?? nowIso(),
      row.lastSeenAt ?? nowIso(),
      row.discoveryQuery ?? null,
      row.discoveryChannel ?? null,
      row.consentStatus ?? "UNKNOWN",
      row.consentDate ?? null,
      row.consentSource ?? null,
      row.consentScope ?? null,
      row.consentPurpose ?? null,
      row.consentEvidence ?? null,
      row.consentVersion ?? null,
      row.leadType ?? "STANDARD",
      row.requestDate ?? null,
      row.requestedService ?? null,
      row.requestEvidence ?? null,
      row.callbackDeadline ?? null,
      row.requestStatus ?? null,
      row.leadScore ?? 0,
      row.scoreBreakdown ?? null,
      row.scoreVersion ?? null,
      row.scoredAt ?? null,
      row.qualificationStatus ?? "NEW",
      row.contactabilityStatus ?? "UNKNOWN",
      row.rejectionReason ?? null,
      row.reviewStatus ?? "PENDING",
      row.campaign ?? null,
      row.exportBatchId ?? null,
      row.tags ?? "[]",
      row.researchNotes ?? null,
      row.duplicateOfId ?? null,
      row.duplicateKind ?? null,
      row.createdAt,
      row.updatedAt,
    );
}

function getLead(id: string): Lead | null {
  const row = sqlite.prepare(`SELECT * FROM leads WHERE id = ?`).get(id) as LeadRow | undefined;
  return row ? mapLead(row) : null;
}

function listLeads(filters: Record<string, string | undefined>): Lead[] {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const add = (sql: string, v: string) => {
    where.push(sql);
    params.push(v);
  };
  if (filters.homeownerStatus) add(`homeowner_status = ?`, filters.homeownerStatus);
  if (filters.residenceStatus) add(`residence_status = ?`, filters.residenceStatus);
  if (filters.consentStatus) add(`consent_status = ?`, filters.consentStatus);
  if (filters.qualificationStatus) add(`qualification_status = ?`, filters.qualificationStatus);
  if (filters.contactabilityStatus) add(`contactability_status = ?`, filters.contactabilityStatus);
  if (filters.departmentCode) add(`department_code = ?`, filters.departmentCode);
  if (filters.region) add(`region = ?`, filters.region);
  if (filters.sourceType) add(`source_type = ?`, filters.sourceType);
  if (filters.reviewStatus) add(`review_status = ?`, filters.reviewStatus);
  if (filters.campaign) add(`campaign = ?`, filters.campaign);
  if (filters.serviceZone) add(`service_zone = ?`, filters.serviceZone);
  if (filters.phoneType) add(`phone_number_type = ?`, filters.phoneType);
  if (filters.scoreMin) {
    where.push(`lead_score >= ?`);
    params.push(Number(filters.scoreMin));
  }
  if (filters.scoreMax) {
    where.push(`lead_score <= ?`);
    params.push(Number(filters.scoreMax));
  }
  if (filters.search) {
    where.push(
      `(full_name LIKE ? OR phone_normalized LIKE ? OR email LIKE ? OR commune LIKE ? OR address LIKE ?)`,
    );
    const s = `%${filters.search}%`;
    params.push(s, s, s, s, s);
  }
  if (filters.hasPhone === "1" || filters.hasPhone === "true") {
    where.push(`phone_normalized IS NOT NULL AND phone_normalized != '' AND phone_valid = 1`);
  }
  if (filters.hasPhone === "0" || filters.hasPhone === "false") {
    where.push(`(phone_normalized IS NULL OR phone_normalized = '' OR phone_valid IS NULL OR phone_valid = 0)`);
  }
  if (filters.neverExported === "1" || filters.neverExported === "true") {
    where.push(`(export_batch_id IS NULL OR export_batch_id = '')`);
  }
  if (filters.callQueue === "1" || filters.callQueue === "true") {
    where.push(
      `phone_normalized IS NOT NULL AND phone_normalized != '' AND phone_valid = 1 AND (export_batch_id IS NULL OR export_batch_id = '')`,
    );
  }
  const sort =
    filters.sort === "updated"
      ? "updated_at DESC"
      : filters.sort === "score"
        ? "lead_score DESC, COALESCE(found_at, created_at) DESC"
        : filters.sort === "zone"
          ? "COALESCE(service_zone, department_code, '') ASC, COALESCE(found_at, created_at) DESC"
          : filters.sort === "region"
            ? "COALESCE(region, '') ASC, COALESCE(department_code, '') ASC, COALESCE(found_at, created_at) DESC"
            : "COALESCE(found_at, created_at) DESC";
  const sql = `SELECT * FROM leads ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY ${sort}`;
  const rows = sqlite.prepare(sql).all(...params) as LeadRow[];
  return rows.map(mapLead);
}

app.get("/api/health", (c) => c.json({ ok: true, app: "lead-research", db: "node:sqlite" }));

app.get("/api/meta/zones", (c) => {
  const regionsDb = sqlite
    .prepare(
      `SELECT DISTINCT region AS v FROM leads WHERE region IS NOT NULL AND region != '' ORDER BY region`,
    )
    .all() as { v: string }[];
  const zonesDb = sqlite
    .prepare(
      `SELECT DISTINCT service_zone AS v FROM leads WHERE service_zone IS NOT NULL AND service_zone != '' ORDER BY service_zone`,
    )
    .all() as { v: string }[];
  const deptsDb = sqlite
    .prepare(
      `SELECT DISTINCT department_code AS code, department_name AS name FROM leads
       WHERE department_code IS NOT NULL AND department_code != ''
       ORDER BY department_code`,
    )
    .all() as { code: string; name: string | null }[];
  return c.json({
    knownRegions: listKnownRegions(),
    regionsInDb: regionsDb.map((r) => r.v),
    serviceZonesInDb: zonesDb.map((r) => r.v),
    departmentsInDb: deptsDb,
  });
});

/** Fill region / department name / service zone from postal or dept code. */
app.post("/api/leads/backfill-geo", (c) => {
  const rows = sqlite.prepare(`SELECT * FROM leads`).all() as LeadRow[];
  let updated = 0;
  for (const r of rows) {
    const draft: LeadDraft = {
      ...mapLead(r),
      id: r.id,
      createdAt: r.created_at,
      updatedAt: nowIso(),
    };
    applyPhoneAndGeo(draft);
    sqlite
      .prepare(
        `UPDATE leads SET department_code=?, department_name=?, region=?, service_zone=?, geo_source=?, updated_at=? WHERE id=?`,
      )
      .run(
        draft.departmentCode ?? null,
        draft.departmentName ?? null,
        draft.region ?? null,
        draft.serviceZone ?? null,
        draft.geoSource ?? null,
        draft.updatedAt,
        r.id,
      );
    updated++;
  }
  audit("backfill_geo", null, null, { updated });
  return c.json({ updated });
});

app.get("/api/dashboard", (c) => {
  const rows = listLeads({});
  const count = (pred: (r: Lead) => boolean) => rows.filter(pred).length;
  return c.json({
    total: rows.length,
    new: count((r) => r.qualificationStatus === "NEW"),
    needsReview: count((r) => r.qualificationStatus === "NEEDS_REVIEW"),
    qualified: count((r) => r.qualificationStatus === "QUALIFIED"),
    readyForExport: count((r) => r.qualificationStatus === "READY_FOR_EXPORT"),
    rejected: count((r) => r.qualificationStatus === "REJECTED"),
    duplicates: count((r) => r.qualificationStatus === "DUPLICATE" || Boolean(r.duplicateOfId)),
    ownerVerifiedPct:
      rows.length === 0
        ? 0
        : Math.round(
            (100 *
              count((r) =>
                ["VERIFIED_OWNER", "VERIFIED_OWNER_OCCUPIER"].includes(r.homeownerStatus),
              )) /
              rows.length,
          ),
    primaryResidencePct:
      rows.length === 0
        ? 0
        : Math.round((100 * count((r) => r.residenceStatus === "PRIMARY_RESIDENCE")) / rows.length),
    validPhonePct:
      rows.length === 0 ? 0 : Math.round((100 * count((r) => Boolean(r.phoneValid))) / rows.length),
    consentValidPct:
      rows.length === 0
        ? 0
        : Math.round((100 * count((r) => r.consentStatus === "VALID")) / rows.length),
    withPhone: count((r) => Boolean(r.phoneNormalized && r.phoneValid)),
    withoutPhone: count((r) => !(r.phoneNormalized && r.phoneValid)),
    neverExported: count((r) => !r.exportBatchId),
    callQueue: count((r) => Boolean(r.phoneNormalized && r.phoneValid && !r.exportBatchId)),
  });
});

app.get("/api/leads", (c) => {
  const q = c.req.query();
  const page = Math.max(1, Number(q.page ?? 1));
  const pageSize = Math.min(200, Math.max(10, Number(q.pageSize ?? 50)));
  const all = listLeads(q);
  return c.json({
    total: all.length,
    page,
    pageSize,
    data: all.slice((page - 1) * pageSize, page * pageSize),
  });
});

app.get("/api/leads/:id", (c) => {
  const row = getLead(c.req.param("id"));
  if (!row) return c.json({ error: "NOT_FOUND" }, 404);
  const history = sqlite
    .prepare(`SELECT * FROM audit_events WHERE lead_id = ? ORDER BY created_at DESC`)
    .all(row.id);
  return c.json({ data: row, history });
});

app.post("/api/leads", async (c) => {
  const body = await c.req.json();
  const ts = nowIso();
  const row: LeadDraft = {
    id: randomUUID(),
    firstName: body.firstName ?? "",
    lastName: body.lastName ?? "",
    fullName: "",
    email: body.email ?? null,
    phoneRaw: body.phone ?? body.phoneRaw ?? null,
    address: body.address ?? null,
    postalCode: body.postalCode ?? null,
    commune: body.commune ?? null,
    homeownerStatus: body.homeownerStatus ?? "UNKNOWN",
    residenceStatus: body.residenceStatus ?? "UNKNOWN",
    sourceType: body.sourceType ?? "MANUAL",
    sourceProvider: body.sourceProvider ?? null,
    externalLeadId: body.externalLeadId ?? null,
    originalSource: body.originalSource ?? null,
    consentStatus: body.consentStatus ?? "UNKNOWN",
    consentDate: body.consentDate ?? null,
    consentSource: body.consentSource ?? null,
    consentEvidence: body.consentEvidence ?? null,
    leadType: body.leadType ?? "STANDARD",
    campaign: body.campaign ?? null,
    tags: JSON.stringify(body.tags ?? []),
    researchNotes: body.researchNotes ?? null,
    qualificationStatus: "NEW",
    reviewStatus: "PENDING",
    importedAt: ts,
    foundAt: body.foundAt ?? ts,
    lastSeenAt: ts,
    discoveryChannel: body.discoveryChannel ?? "MANUAL",
    discoveryQuery: body.discoveryQuery ?? null,
    createdAt: ts,
    updatedAt: ts,
  };
  applyPhoneAndGeo(row);
  insertLead(row);
  audit("create", row.id, null, row);
  return c.json({ data: getLead(row.id) }, 201);
});

app.patch("/api/leads/:id", async (c) => {
  const id = c.req.param("id");
  const existing = getLead(id);
  if (!existing) return c.json({ error: "NOT_FOUND" }, 404);
  const body = await c.req.json();
  const next: LeadDraft = {
    ...existing,
    ...body,
    id,
    updatedAt: nowIso(),
  };
  if (body.phone || body.phoneRaw) next.phoneRaw = body.phone ?? body.phoneRaw;
  applyPhoneAndGeo(next);
  sqlite
    .prepare(
      `UPDATE leads SET
      first_name=?, last_name=?, full_name=?, email=?,
      phone_raw=?, phone_normalized=?, phone_country=?, phone_number_type=?, phone_national_prefix=?,
      phone_number_category=?, phone_prefix_metadata=?, phone_valid=?,
      address=?, postal_code=?, commune=?, insee_commune_code=?, department_code=?, department_name=?,
      region=?, service_zone=?, latitude=?, longitude=?, geo_source=?,
      homeowner_status=?, ownership_source=?, ownership_evidence=?, ownership_confidence=?, ownership_verified_at=?,
      residence_status=?, residence_source=?, residence_evidence=?, residence_confidence=?, residence_verified_at=?,
      source_type=?, source_provider=?, external_lead_id=?, original_source=?, source_url=?, imported_at=?, last_verified_at=?,
      consent_status=?, consent_date=?, consent_source=?, consent_scope=?, consent_purpose=?, consent_evidence=?, consent_version=?,
      lead_type=?, request_date=?, requested_service=?, request_evidence=?, callback_deadline=?, request_status=?,
      lead_score=?, score_breakdown=?, score_version=?, scored_at=?,
      qualification_status=?, contactability_status=?, rejection_reason=?, review_status=?,
      campaign=?, export_batch_id=?, tags=?, research_notes=?, duplicate_of_id=?, duplicate_kind=?,
      updated_at=?
      WHERE id=?`,
    )
    .run(
      next.firstName ?? "",
      next.lastName ?? "",
      next.fullName ?? "",
      next.email ?? null,
      next.phoneRaw ?? null,
      next.phoneNormalized ?? null,
      next.phoneCountry ?? "FR",
      next.phoneNumberType ?? null,
      next.phoneNationalPrefix ?? null,
      next.phoneNumberCategory ?? null,
      next.phonePrefixMetadata ?? null,
      next.phoneValid == null ? null : next.phoneValid ? 1 : 0,
      next.address ?? null,
      next.postalCode ?? null,
      next.commune ?? null,
      next.inseeCommuneCode ?? null,
      next.departmentCode ?? null,
      next.departmentName ?? null,
      next.region ?? null,
      next.serviceZone ?? null,
      next.latitude ?? null,
      next.longitude ?? null,
      next.geoSource ?? null,
      next.homeownerStatus ?? "UNKNOWN",
      next.ownershipSource ?? null,
      next.ownershipEvidence ?? null,
      next.ownershipConfidence ?? null,
      next.ownershipVerifiedAt ?? null,
      next.residenceStatus ?? "UNKNOWN",
      next.residenceSource ?? null,
      next.residenceEvidence ?? null,
      next.residenceConfidence ?? null,
      next.residenceVerifiedAt ?? null,
      next.sourceType ?? "CSV",
      next.sourceProvider ?? null,
      next.externalLeadId ?? null,
      next.originalSource ?? null,
      next.sourceUrl ?? null,
      next.importedAt ?? null,
      next.lastVerifiedAt ?? null,
      next.consentStatus ?? "UNKNOWN",
      next.consentDate ?? null,
      next.consentSource ?? null,
      next.consentScope ?? null,
      next.consentPurpose ?? null,
      next.consentEvidence ?? null,
      next.consentVersion ?? null,
      next.leadType ?? "STANDARD",
      next.requestDate ?? null,
      next.requestedService ?? null,
      next.requestEvidence ?? null,
      next.callbackDeadline ?? null,
      next.requestStatus ?? null,
      next.leadScore ?? 0,
      next.scoreBreakdown ?? null,
      next.scoreVersion ?? null,
      next.scoredAt ?? null,
      next.qualificationStatus ?? "NEW",
      next.contactabilityStatus ?? "UNKNOWN",
      next.rejectionReason ?? null,
      next.reviewStatus ?? "PENDING",
      next.campaign ?? null,
      next.exportBatchId ?? null,
      next.tags ?? "[]",
      next.researchNotes ?? null,
      next.duplicateOfId ?? null,
      next.duplicateKind ?? null,
      next.updatedAt,
      id,
    );
  audit("edit", id, existing, next);
  return c.json({ data: getLead(id) });
});

app.post("/api/leads/:id/review", async (c) => {
  const id = c.req.param("id");
  const existing = getLead(id);
  if (!existing) return c.json({ error: "NOT_FOUND" }, 404);
  const body = await c.req.json<{
    decision: "APPROVE" | "REJECT" | "NEEDS_REVIEW" | "DUPLICATE";
    reason?: string;
  }>();

  let qualificationStatus = existing.qualificationStatus;
  let reviewStatus = "DONE";
  let rejectionReason = existing.rejectionReason;

  if (body.decision === "APPROVE") {
    const q = evaluateContactabilityAndQualification({
      homeownerStatus: existing.homeownerStatus,
      residenceStatus: existing.residenceStatus,
      consentStatus: existing.consentStatus,
      phoneValid: existing.phoneValid,
      requireOwnerOccupier: true,
      requirePrimaryResidence: true,
    });
    if (q.contactabilityStatus !== "CALLABLE" || q.blockers.length) {
      return c.json(
        {
          error: "NOT_READY",
          message: "Cannot approve for export: blockers remain.",
          blockers: q.blockers,
          contactabilityStatus: q.contactabilityStatus,
        },
        422,
      );
    }
    qualificationStatus = "READY_FOR_EXPORT";
  } else if (body.decision === "REJECT") {
    qualificationStatus = "REJECTED";
    rejectionReason = body.reason ?? "manual_reject";
  } else if (body.decision === "NEEDS_REVIEW") {
    qualificationStatus = "NEEDS_REVIEW";
    reviewStatus = "PENDING";
  } else if (body.decision === "DUPLICATE") {
    qualificationStatus = "DUPLICATE";
  }

  const contactability = evaluateContactabilityAndQualification({
    homeownerStatus: existing.homeownerStatus,
    residenceStatus: existing.residenceStatus,
    consentStatus: existing.consentStatus,
    phoneValid: existing.phoneValid,
  }).contactabilityStatus;

  sqlite
    .prepare(
      `UPDATE leads SET qualification_status=?, review_status=?, rejection_reason=?, contactability_status=?, last_verified_at=?, updated_at=? WHERE id=?`,
    )
    .run(qualificationStatus, reviewStatus, rejectionReason, contactability, nowIso(), nowIso(), id);
  audit("review", id, existing, { decision: body.decision, qualificationStatus }, body.reason);
  return c.json({ data: getLead(id) });
});

app.post("/api/leads/bulk", async (c) => {
  const body = await c.req.json<{
    ids: string[];
    action: "tag" | "status" | "reject" | "zone";
    value?: string;
    reason?: string;
  }>();
  if (!body.ids?.length) return c.json({ error: "NO_IDS" }, 400);
  let updated = 0;
  for (const id of body.ids) {
    const existing = getLead(id);
    if (!existing) continue;
    if (body.action === "tag" && body.value) {
      const tags = JSON.parse(existing.tags || "[]") as string[];
      if (!tags.includes(body.value)) tags.push(body.value);
      sqlite.prepare(`UPDATE leads SET tags=?, updated_at=? WHERE id=?`).run(JSON.stringify(tags), nowIso(), id);
      updated++;
    } else if (body.action === "zone" && body.value) {
      sqlite.prepare(`UPDATE leads SET service_zone=?, updated_at=? WHERE id=?`).run(body.value, nowIso(), id);
      updated++;
    } else if (body.action === "status" && body.value) {
      sqlite
        .prepare(`UPDATE leads SET qualification_status=?, updated_at=? WHERE id=?`)
        .run(body.value, nowIso(), id);
      updated++;
    } else if (body.action === "reject") {
      sqlite
        .prepare(`UPDATE leads SET qualification_status='REJECTED', rejection_reason=?, updated_at=? WHERE id=?`)
        .run(body.reason ?? "bulk_reject", nowIso(), id);
      updated++;
    }
  }
  audit("bulk", null, null, { action: body.action, count: updated, ids: body.ids }, body.reason);
  return c.json({ updated });
});

const COLUMN_ALIASES: Record<string, string> = {
  first_name: "firstName",
  firstname: "firstName",
  prenom: "firstName",
  last_name: "lastName",
  lastname: "lastName",
  nom: "lastName",
  phone: "phoneRaw",
  telephone: "phoneRaw",
  mobile: "phoneRaw",
  email: "email",
  address: "address",
  adresse: "address",
  postal_code: "postalCode",
  code_postal: "postalCode",
  cp: "postalCode",
  city: "commune",
  commune: "commune",
  ville: "commune",
  source: "sourceProvider",
  consent_status: "consentStatus",
  homeowner_status: "homeownerStatus",
  residence_status: "residenceStatus",
  external_id: "externalLeadId",
  campaign: "campaign",
};

app.post("/api/import/preview", async (c) => {
  const body = await c.req.json<{ csv: string }>();
  const parsed = Papa.parse<Record<string, string>>(body.csv, { header: true, skipEmptyLines: true });
  const columns = parsed.meta.fields ?? [];
  const suggestedMapping: Record<string, string> = {};
  for (const col of columns) {
    const key = col.trim().toLowerCase().replace(/\s+/g, "_");
    if (COLUMN_ALIASES[key]) suggestedMapping[col] = COLUMN_ALIASES[key];
  }
  return c.json({
    columns,
    suggestedMapping,
    previewRows: parsed.data.slice(0, 10),
    totalRows: parsed.data.length,
    errors: parsed.errors.slice(0, 20),
  });
});

app.post("/api/import/commit", async (c) => {
  const body = await c.req.json<{
    csv: string;
    mapping: Record<string, string>;
    sourceType?: string;
    sourceProvider?: string;
    /** Default true: never import rows without a valid FR phone (call-queue quality). */
    requirePhone?: boolean;
  }>();
  const requirePhone = body.requirePhone !== false;
  const parsed = Papa.parse<Record<string, string>>(body.csv, { header: true, skipEmptyLines: true });
  const existingPhones = new Set(
    (sqlite.prepare(`SELECT phone_normalized AS p FROM leads WHERE phone_normalized IS NOT NULL`).all() as { p: string }[]).map(
      (r) => r.p,
    ),
  );

  const result = {
    imported: 0,
    duplicates: 0,
    rejected: 0,
    skippedNoPhone: 0,
    missingSource: 0,
    missingAuth: 0,
    invalidPhone: 0,
    warnings: [] as string[],
    rejectedRows: [] as Record<string, string>[],
  };

  const ts = nowIso();
  for (const raw of parsed.data) {
    const mapped: Record<string, string> = {};
    for (const [csvCol, field] of Object.entries(body.mapping)) {
      if (raw[csvCol] != null && raw[csvCol] !== "") mapped[field] = String(raw[csvCol]).trim();
    }
    if (!mapped.phoneRaw && !mapped.firstName && !mapped.lastName) {
      result.rejected++;
      result.rejectedRows.push({ ...raw, _reason: "empty_row" });
      continue;
    }

    const phone = normalizeFrenchPhone(mapped.phoneRaw ?? null);
    if (!phone.valid) {
      result.invalidPhone++;
      if (requirePhone) {
        result.skippedNoPhone++;
        result.rejectedRows.push({ ...raw, _reason: "missing_or_invalid_phone" });
        continue;
      }
      result.warnings.push(`Invalid phone kept (requirePhone=false): ${mapped.phoneRaw ?? ""}`);
    }

    let duplicateOfId: string | null = null;
    let duplicateKind: string | null = null;
    if (phone.normalized && existingPhones.has(phone.normalized)) {
      const match = sqlite
        .prepare(`SELECT id FROM leads WHERE phone_normalized = ?`)
        .get(phone.normalized) as { id: string } | undefined;
      duplicateOfId = match?.id ?? null;
      duplicateKind = "exact_phone";
      result.duplicates++;
    }

    const consentStatus = mapped.consentStatus || "UNKNOWN";
    if (consentStatus === "UNKNOWN" || consentStatus === "NOT_PROVIDED") result.missingAuth++;
    const sourceType = body.sourceType || mapped.sourceType || "CSV";
    if (!body.sourceProvider && !mapped.sourceProvider) result.missingSource++;

    const id = randomUUID();
    const row: LeadDraft = {
      id,
      firstName: mapped.firstName ?? "",
      lastName: mapped.lastName ?? "",
      fullName: "",
      email: mapped.email ?? null,
      phoneRaw: mapped.phoneRaw ?? null,
      address: mapped.address ?? null,
      postalCode: mapped.postalCode ?? null,
      commune: mapped.commune ?? null,
      homeownerStatus: mapped.homeownerStatus || "UNKNOWN",
      residenceStatus: mapped.residenceStatus || "UNKNOWN",
      sourceType,
      sourceProvider: body.sourceProvider || mapped.sourceProvider || null,
      externalLeadId: mapped.externalLeadId ?? null,
      originalSource: mapped.originalSource ?? null,
      consentStatus,
      consentDate: mapped.consentDate ?? null,
      consentSource: mapped.consentSource ?? null,
      consentEvidence: mapped.consentEvidence ?? null,
      campaign: mapped.campaign ?? null,
      tags: "[]",
      qualificationStatus: duplicateOfId ? "DUPLICATE" : "NEW",
      reviewStatus: "PENDING",
      duplicateOfId,
      duplicateKind,
      importedAt: ts,
      foundAt: ts,
      lastSeenAt: ts,
      discoveryChannel: "CSV_IMPORT",
      discoveryQuery: body.sourceProvider || "csv",
      createdAt: ts,
      updatedAt: ts,
    };
    applyPhoneAndGeo(row);
    insertLead(row);
    if (phone.normalized) existingPhones.add(phone.normalized);
    result.imported++;
  }

  audit("import", null, null, result);
  return c.json({ result });
});

app.get("/api/discover/presets", (c) =>
  c.json({
    mode: "business",
    queries: BUSINESS_TRADE_PRESETS,
    note: "BUSINESS trade keywords only (plombier etc. = companies). Do NOT use for homeowner/people search. People mode uses department residential sales + CSV import.",
  }),
);

async function upsertCandidates(
  candidates: DiscoveredCandidate[],
  queryLabel: string,
  sourceProvider: string,
): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;
  const ts = nowIso();

  for (const cand of candidates) {
    if (getSearchSettings().geocodeAddresses && cand.address && (!cand.latitude || !cand.postalCode)) {
      try {
        const geo = await geocodeBan(`${cand.address} ${cand.postalCode ?? ""} ${cand.commune ?? ""}`);
        if (geo) {
          cand.address = geo.label || cand.address;
          cand.postalCode = cand.postalCode || geo.postalCode;
          cand.commune = cand.commune || geo.commune;
          cand.inseeCommuneCode = cand.inseeCommuneCode || geo.insee;
          cand.latitude = cand.latitude ?? geo.lat;
          cand.longitude = cand.longitude ?? geo.lon;
        }
      } catch {
        /* optional */
      }
    }
    const existing = sqlite
      .prepare(`SELECT id FROM leads WHERE external_lead_id = ?`)
      .get(cand.externalLeadId) as { id: string } | undefined;

    if (existing) {
      sqlite
        .prepare(
          `UPDATE leads SET last_seen_at=?, discovery_query=?, updated_at=?,
           address=COALESCE(?, address), postal_code=COALESCE(?, postal_code),
           commune=COALESCE(?, commune), research_notes=COALESCE(research_notes,'') || ?
           WHERE id=?`,
        )
        .run(
          ts,
          queryLabel,
          ts,
          cand.address,
          cand.postalCode,
          cand.commune,
          `\n[${ts}] Re-discovered via ${cand.discoveryChannel}.`,
          existing.id,
        );
      updated++;
      continue;
    }

    const row: LeadDraft = {
      id: randomUUID(),
      firstName: cand.firstName,
      lastName: cand.lastName,
      fullName: cand.fullName,
      email: null,
      phoneRaw: null,
      address: cand.address,
      postalCode: cand.postalCode,
      commune: cand.commune,
      inseeCommuneCode: cand.inseeCommuneCode,
      departmentCode: cand.departmentCode,
      latitude: cand.latitude,
      longitude: cand.longitude,
      homeownerStatus: "UNKNOWN",
      residenceStatus: "UNKNOWN",
      consentStatus: "UNKNOWN",
      sourceType: "API",
      sourceProvider,
      externalLeadId: cand.externalLeadId,
      originalSource: cand.originalSource,
      sourceUrl: cand.sourceUrl,
      discoveryChannel: cand.discoveryChannel,
      discoveryQuery: queryLabel,
      foundAt: ts,
      lastSeenAt: ts,
      importedAt: ts,
      leadType: "STANDARD",
      tags: JSON.stringify(cand.tags),
      researchNotes: cand.researchNotes,
      qualificationStatus: "NEEDS_REVIEW",
      reviewStatus: "PENDING",
      createdAt: ts,
      updatedAt: ts,
    };
    applyPhoneAndGeo(row);
    insertLead(row);
    created++;
  }
  return { created, updated };
}

function checkpointRun(
  runId: string,
  progress: Record<string, unknown>,
  counts?: { found?: number; created?: number; updated?: number },
) {
  const ts = nowIso();
  sqlite
    .prepare(
      `UPDATE discovery_runs SET progress_json=?, last_checkpoint_at=?, status='running',
       found_count=COALESCE(?, found_count), created_count=COALESCE(?, created_count), updated_count=COALESCE(?, updated_count)
       WHERE id=?`,
    )
    .run(
      JSON.stringify(progress),
      ts,
      counts?.found ?? null,
      counts?.created ?? null,
      counts?.updated ?? null,
      runId,
    );
}

const peopleJobCancel = new Map<string, boolean>();

export type SearchSettings = {
  mode: "people" | "business";
  departmentCode: string;
  untilComplete: boolean;
  perCommuneLimit: number;
  delayMs: number;
  geocodeAddresses: boolean;
  businessPreferNewest: boolean;
  businessEiOnly: boolean;
  businessDeep: boolean;
};

const DEFAULT_SEARCH_SETTINGS: SearchSettings = {
  mode: "people",
  departmentCode: "69",
  untilComplete: true,
  perCommuneLimit: 15,
  delayMs: 250,
  geocodeAddresses: true,
  businessPreferNewest: true,
  businessEiOnly: true,
  businessDeep: true,
};

function getSearchSettings(): SearchSettings {
  const row = sqlite.prepare(`SELECT value_json FROM app_settings WHERE key = 'search'`).get() as
    | { value_json: string }
    | undefined;
  if (!row) return { ...DEFAULT_SEARCH_SETTINGS };
  try {
    return { ...DEFAULT_SEARCH_SETTINGS, ...(JSON.parse(row.value_json) as Partial<SearchSettings>) };
  } catch {
    return { ...DEFAULT_SEARCH_SETTINGS };
  }
}

function saveSearchSettings(patch: Partial<SearchSettings>): SearchSettings {
  const next = { ...getSearchSettings(), ...patch };
  sqlite
    .prepare(
      `INSERT INTO app_settings (key, value_json, updated_at) VALUES ('search', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
    )
    .run(JSON.stringify(next), nowIso());
  return next;
}

app.get("/api/settings/search", (c) => c.json({ settings: getSearchSettings(), defaults: DEFAULT_SEARCH_SETTINGS }));

app.put("/api/settings/search", async (c) => {
  const body = await c.req.json<Partial<SearchSettings>>();
  const settings = saveSearchSettings(body);
  return c.json({ settings });
});

async function runPeopleDiscover(opts: {
  runId: string;
  departmentCode: string;
  startIndex: number;
  queryLabel: string;
  untilComplete?: boolean;
  maxCommunes?: number;
  perCommuneLimit?: number;
  delayMs?: number;
  focusQuery?: string | null;
}) {
  const settings = getSearchSettings();
  let createdTotal = 0;
  let updatedTotal = 0;
  let foundTotal = 0;
  peopleJobCancel.set(opts.runId, false);

  const result = await discoverPeopleInDepartment({
    departmentCode: opts.departmentCode,
    focusQuery: opts.focusQuery,
    untilComplete: opts.untilComplete !== false,
    maxCommunes: opts.maxCommunes,
    startIndex: opts.startIndex,
    perCommuneLimit: opts.perCommuneLimit ?? settings.perCommuneLimit,
    delayMs: opts.delayMs ?? settings.delayMs,
    shouldCancel: () => peopleJobCancel.get(opts.runId) === true,
    onProgress: async (p) => {
      checkpointRun(
        opts.runId,
        {
          mode: "people",
          departmentCode: opts.departmentCode,
          communeIndex: p.communeIndex,
          communeTotal: p.communeTotal,
          communeName: p.communeName,
          communeCode: p.communeCode,
          foundSoFar: foundTotal,
          percent: p.communeTotal ? Math.round((100 * p.communeIndex) / p.communeTotal) : 0,
          status: p.status,
          untilComplete: true,
          focusQuery: opts.focusQuery || null,
          matchedBy: p.matchedBy,
        },
        { found: foundTotal, created: createdTotal, updated: updatedTotal },
      );
    },
    onCandidates: async (batch) => {
      if (!batch.length) return;
      const r = await upsertCandidates(batch, opts.queryLabel, "dvf_open_data");
      createdTotal += r.created;
      updatedTotal += r.updated;
      foundTotal += batch.length;
    },
  });

  const done = !result.cancelled && result.nextIndex >= result.communesTotal;
  const progress = {
    mode: "people",
    departmentCode: opts.departmentCode,
    communeIndex: result.nextIndex,
    communeTotal: result.communesTotal,
    nextIndex: result.nextIndex,
    foundSoFar: foundTotal,
    percent: result.communesTotal
      ? Math.round((100 * result.nextIndex) / result.communesTotal)
      : 0,
    status: result.cancelled ? "cancelled" : done ? "done" : "interrupted",
    untilComplete: true,
    focusQuery: opts.focusQuery || null,
    focused: result.focused,
    matchedBy: result.matchedBy,
  };
  sqlite
    .prepare(
      `UPDATE discovery_runs SET status=?, found_count=?, created_count=?, updated_count=?, progress_json=?, last_checkpoint_at=?, finished_at=? WHERE id=?`,
    )
    .run(
      result.cancelled ? "cancelled" : done ? "done" : "interrupted",
      foundTotal,
      createdTotal,
      updatedTotal,
      JSON.stringify(progress),
      nowIso(),
      done || result.cancelled ? nowIso() : null,
      opts.runId,
    );
  peopleJobCancel.delete(opts.runId);

  return {
    found: foundTotal,
    created: createdTotal,
    updated: updatedTotal,
    progress,
    done,
    cancelled: result.cancelled,
  };
}

/** People (default) or business discovery — progress checkpointed to SQLite. */
app.post("/api/discover", async (c) => {
  const body = await c.req.json<{
    mode?: "people" | "business";
    resumeRunId?: string;
    q?: string;
    queries?: string[];
    usePresets?: boolean;
    departmentCode?: string;
    maxCommunes?: number;
    limit?: number;
    limitPerQuery?: number;
    maxPages?: number;
    maxPagesPerQuery?: number;
    maxTotal?: number;
    channel?: string;
    preferNewest?: boolean;
    individualEntrepreneursOnly?: boolean;
    personLikeOnly?: boolean;
  }>();

  const mode = body.mode === "business" ? "business" : "people";

  // Resume interrupted run (background until complete)
  if (body.resumeRunId) {
    const prev = sqlite
      .prepare(`SELECT * FROM discovery_runs WHERE id = ?`)
      .get(body.resumeRunId) as {
      id: string;
      mode: string | null;
      config_json: string | null;
      progress_json: string | null;
      query: string;
      status: string;
    } | undefined;
    if (!prev) return c.json({ error: "RUN_NOT_FOUND" }, 404);
    const config = prev.config_json ? (JSON.parse(prev.config_json) as Record<string, unknown>) : {};
    const progress = prev.progress_json
      ? (JSON.parse(prev.progress_json) as { nextIndex?: number; communeIndex?: number })
      : {};
    const departmentCode = String(config.departmentCode || body.departmentCode || getSearchSettings().departmentCode);
    if (!departmentCode) return c.json({ error: "DEPARTMENT_REQUIRED" }, 400);
    const startIndex = Number(progress.nextIndex ?? progress.communeIndex ?? 0);
    const focusQuery = String(config.focusQuery || body.q || "").trim() || null;
    sqlite
      .prepare(`UPDATE discovery_runs SET status='running', error=NULL, last_checkpoint_at=? WHERE id=?`)
      .run(nowIso(), prev.id);

    void runPeopleDiscover({
      runId: prev.id,
      departmentCode,
      startIndex,
      queryLabel: prev.query,
      untilComplete: true,
      focusQuery,
    }).catch((e) => {
      const msg = e instanceof Error ? e.message : "DISCOVER_FAILED";
      sqlite
        .prepare(
          `UPDATE discovery_runs SET status='interrupted', error=?, last_checkpoint_at=? WHERE id=?`,
        )
        .run(msg, nowIso(), prev.id);
    });

    return c.json({
      runId: prev.id,
      mode: "people",
      resumed: true,
      status: "running",
      background: true,
      warning: "Resumed — will keep searching every remaining commune until done. Poll runs for progress.",
    });
  }

  if (mode === "people") {
    const settings = getSearchSettings();
    const departmentCode = (body.departmentCode || settings.departmentCode || "").trim();
    if (!departmentCode) {
      return c.json(
        {
          error: "DEPARTMENT_REQUIRED",
          message:
            "People mode needs a department (set in Search options or pass departmentCode).",
        },
        400,
      );
    }
    const focusQuery = (body.q || "").trim() || null;
    const runId = randomUUID();
    const started = nowIso();
    const queryLabel = focusQuery
      ? `people:${departmentCode}:${focusQuery.slice(0, 80)}`
      : `people:dept:${departmentCode}`;
    const config = {
      mode: "people",
      departmentCode,
      untilComplete: true,
      perCommuneLimit: settings.perCommuneLimit,
      delayMs: settings.delayMs,
      focusQuery,
    };
    sqlite
      .prepare(
        `INSERT INTO discovery_runs (id, channel, query, status, found_count, created_count, updated_count, skipped_count, started_at, mode, config_json, progress_json, last_checkpoint_at)
         VALUES (?,?,?,'running',0,0,0,0,?,?,?,?,?)`,
      )
      .run(
        runId,
        "FR_DVF_PEOPLE",
        queryLabel,
        started,
        "people",
        JSON.stringify(config),
        JSON.stringify({ nextIndex: 0, percent: 0, untilComplete: true, focusQuery }),
        started,
      );

    void runPeopleDiscover({
      runId,
      departmentCode,
      startIndex: 0,
      queryLabel,
      untilComplete: true,
      perCommuneLimit: settings.perCommuneLimit,
      delayMs: settings.delayMs,
      focusQuery,
    }).catch((e) => {
      const msg = e instanceof Error ? e.message : "DISCOVER_FAILED";
      sqlite
        .prepare(
          `UPDATE discovery_runs SET status='interrupted', error=?, last_checkpoint_at=? WHERE id=?`,
        )
        .run(msg, nowIso(), runId);
    });

    audit("discover", null, null, { runId, mode: "people", departmentCode, focusQuery, background: true });
    return c.json({
      runId,
      mode: "people",
      status: "running",
      background: true,
      departmentCode,
      focusQuery,
      warning: focusQuery
        ? `Focused search for « ${focusQuery} » — digs deeper in matching cities/streets. Still no phones in open data.`
        : "Whole-department search started. Type a city/postal/street in the search box next time to focus and find more there.",
    });
  }

  // BUSINESS mode (explicit) — company register; not homeowners
  const queries = [
    ...(body.queries ?? []),
    ...(body.q?.trim() ? [body.q.trim()] : []),
    ...(body.usePresets ? BUSINESS_TRADE_PRESETS : []),
  ]
    .map((q) => q.trim())
    .filter(Boolean);
  const uniqueQueries = [...new Set(queries)];
  if (uniqueQueries.length === 0) return c.json({ error: "QUERY_REQUIRED" }, 400);

  const runId = randomUUID();
  const started = nowIso();
  const queryLabel = uniqueQueries.length === 1 ? uniqueQueries[0]! : `business:multi:${uniqueQueries.length}`;
  const config = { mode: "business", queries: uniqueQueries, departmentCode: body.departmentCode };
  sqlite
    .prepare(
      `INSERT INTO discovery_runs (id, channel, query, status, found_count, created_count, updated_count, skipped_count, started_at, mode, config_json, progress_json, last_checkpoint_at)
       VALUES (?,?,?,'running',0,0,0,0,?,?,?,?,?)`,
    )
    .run(
      runId,
      body.channel ?? "FR_OPEN_ENTREPRISES",
      queryLabel,
      started,
      "business",
      JSON.stringify(config),
      JSON.stringify({ queriesDone: 0, total: uniqueQueries.length }),
      started,
    );

  try {
    let created = 0;
    let updated = 0;
    const all: DiscoveredCandidate[] = [];

    if (uniqueQueries.length === 1) {
      checkpointRun(runId, { queriesDone: 0, current: uniqueQueries[0], total: 1 });
      const batch = await discoverEntreprises({
        q: uniqueQueries[0]!,
        departmentCode: body.departmentCode,
        limit: body.limit ?? body.maxTotal ?? 80,
        maxPages: body.maxPages ?? body.maxPagesPerQuery ?? 5,
        preferNewest: body.preferNewest !== false,
        individualEntrepreneursOnly: Boolean(body.individualEntrepreneursOnly),
        personLikeOnly: body.personLikeOnly !== false,
      });
      all.push(...batch);
      const r = await upsertCandidates(batch, queryLabel, "recherche-entreprises.api.gouv.fr");
      created += r.created;
      updated += r.updated;
      checkpointRun(runId, { queriesDone: 1, current: uniqueQueries[0], total: 1, foundSoFar: all.length }, {
        found: all.length,
        created,
        updated,
      });
    } else {
      const multi = await discoverMultiQuery({
        queries: uniqueQueries,
        departmentCode: body.departmentCode,
        limitPerQuery: body.limitPerQuery ?? body.limit ?? 40,
        maxPagesPerQuery: body.maxPagesPerQuery ?? body.maxPages ?? 3,
        maxTotal: body.maxTotal ?? 500,
        preferNewest: body.preferNewest !== false,
        individualEntrepreneursOnly: Boolean(body.individualEntrepreneursOnly),
        personLikeOnly: body.personLikeOnly !== false,
        onProgress: async (p) => {
          checkpointRun(
            runId,
            {
              queriesDone: p.index,
              current: p.query,
              total: p.total,
              foundSoFar: p.foundSoFar,
            },
            { found: p.foundSoFar, created, updated },
          );
        },
      });
      all.push(...multi);
      const r = await upsertCandidates(multi, queryLabel, "recherche-entreprises.api.gouv.fr");
      created += r.created;
      updated += r.updated;
    }

    sqlite
      .prepare(
        `UPDATE discovery_runs SET status='done', found_count=?, created_count=?, updated_count=?, finished_at=?, last_checkpoint_at=?, progress_json=? WHERE id=?`,
      )
      .run(
        all.length,
        created,
        updated,
        nowIso(),
        nowIso(),
        JSON.stringify({ queriesDone: uniqueQueries.length, total: uniqueQueries.length, foundSoFar: all.length }),
        runId,
      );

    audit("discover", null, null, {
      runId,
      mode: "business",
      queries: uniqueQueries,
      found: all.length,
      created,
      updated,
    });

    return c.json({
      runId,
      mode: "business",
      queries: uniqueQueries,
      found: all.length,
      created,
      updated,
      warning:
        "BUSINESS mode = company register (plombier etc.). NOT homeowners. Progress was checkpointed. For normal people use People mode or Import CSV.",
      newest: listLeads({ sort: "found" }).slice(0, 15),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "DISCOVER_FAILED";
    sqlite
      .prepare(
        `UPDATE discovery_runs SET status='interrupted', error=?, last_checkpoint_at=? WHERE id=?`,
      )
      .run(msg, nowIso(), runId);
    return c.json({ error: msg, runId, resumable: true }, 502);
  }
});

app.get("/api/discover/runs", (c) => {
  const data = sqlite
    .prepare(`SELECT * FROM discovery_runs ORDER BY started_at DESC LIMIT 50`)
    .all();
  return c.json({ data });
});

app.post("/api/discover/resume", async (c) => {
  const body = await c.req.json<{ runId: string }>();
  if (!body.runId) return c.json({ error: "RUN_ID_REQUIRED" }, 400);
  const prev = sqlite
    .prepare(`SELECT * FROM discovery_runs WHERE id = ?`)
    .get(body.runId) as {
    id: string;
    mode: string | null;
    config_json: string | null;
    progress_json: string | null;
    query: string;
  } | undefined;
  if (!prev) return c.json({ error: "RUN_NOT_FOUND" }, 404);
  if ((prev.mode || "people") !== "people") {
    return c.json({ error: "RESUME_PEOPLE_ONLY", message: "Resume is for people-mode department walks." }, 400);
  }
  const config = prev.config_json ? (JSON.parse(prev.config_json) as Record<string, unknown>) : {};
  const progress = prev.progress_json
    ? (JSON.parse(prev.progress_json) as { nextIndex?: number; communeIndex?: number })
    : {};
  const departmentCode = String(config.departmentCode || getSearchSettings().departmentCode);
  if (!departmentCode) return c.json({ error: "DEPARTMENT_REQUIRED" }, 400);
  sqlite
    .prepare(`UPDATE discovery_runs SET status='running', error=NULL, last_checkpoint_at=? WHERE id=?`)
    .run(nowIso(), prev.id);

  void runPeopleDiscover({
    runId: prev.id,
    departmentCode,
    startIndex: Number(progress.nextIndex ?? progress.communeIndex ?? 0),
    queryLabel: prev.query,
    untilComplete: true,
    perCommuneLimit: Number(config.perCommuneLimit ?? getSearchSettings().perCommuneLimit),
    delayMs: Number(config.delayMs ?? getSearchSettings().delayMs),
    focusQuery: String(config.focusQuery || "").trim() || null,
  }).catch((e) => {
    const msg = e instanceof Error ? e.message : "DISCOVER_FAILED";
    sqlite
      .prepare(`UPDATE discovery_runs SET status='interrupted', error=?, last_checkpoint_at=? WHERE id=?`)
      .run(msg, nowIso(), prev.id);
  });

  return c.json({
    runId: prev.id,
    mode: "people",
    resumed: true,
    status: "running",
    background: true,
    warning: "Resumed in background until all communes are searched.",
  });
});

app.post("/api/discover/cancel", async (c) => {
  const body = await c.req.json<{ runId: string }>();
  if (!body.runId) return c.json({ error: "RUN_ID_REQUIRED" }, 400);
  peopleJobCancel.set(body.runId, true);
  sqlite
    .prepare(`UPDATE discovery_runs SET status='cancelled', last_checkpoint_at=?, finished_at=? WHERE id=? AND status='running'`)
    .run(nowIso(), nowIso(), body.runId);
  return c.json({ ok: true, runId: body.runId });
});

app.get("/api/discover/runs/:id", (c) => {
  const row = sqlite.prepare(`SELECT * FROM discovery_runs WHERE id = ?`).get(c.req.param("id"));
  if (!row) return c.json({ error: "NOT_FOUND" }, 404);
  return c.json({ data: row });
});

app.post("/api/export", async (c) => {
  const body = await c.req.json<{
    preset?: "call_center" | "research" | "appointment";
    format?: "csv" | "json";
    filters?: Record<string, string>;
    onlyReady?: boolean;
    requirePhone?: boolean;
  }>();

  const filters = { ...(body.filters ?? {}) };
  if (body.onlyReady !== false) {
    filters.qualificationStatus = filters.qualificationStatus || "READY_FOR_EXPORT";
  }
  let rows = listLeads(filters).filter(
    (r) =>
      r.qualificationStatus !== "REJECTED" &&
      r.qualificationStatus !== "SUPPRESSED" &&
      r.consentStatus !== "WITHDRAWN",
  );

  // Call-center export: never include leads without a valid phone.
  if ((body.preset ?? "call_center") === "call_center" || body.requirePhone !== false) {
    rows = rows.filter((r) => Boolean(r.phoneNormalized && r.phoneValid));
  }

  const preset = body.preset ?? "call_center";
  const format = body.format ?? "csv";
  const batchId = randomUUID();

  type Out = Record<string, string | number | boolean | null>;
  let out: Out[] = [];
  if (preset === "call_center") {
    out = rows.map((r) => ({
      first_name: r.firstName,
      last_name: r.lastName,
      phone: r.phoneNormalized,
      email: r.email,
      address: r.address,
      postal_code: r.postalCode,
      commune: r.commune,
      department: r.departmentCode,
      homeowner_status: r.homeownerStatus,
      residence_status: r.residenceStatus,
      source: r.sourceProvider || r.sourceType,
      consent_status: r.consentStatus,
      consent_date: r.consentDate,
      campaign: r.campaign,
    }));
  } else if (preset === "appointment") {
    out = rows
      .filter((r) => r.qualificationStatus === "READY_FOR_EXPORT" && r.consentStatus === "VALID")
      .map((r) => ({
        first_name: r.firstName,
        last_name: r.lastName,
        phone: r.phoneNormalized,
        requested_service: r.requestedService,
        request_date: r.requestDate,
      }));
  } else {
    out = rows.map((r) => ({ ...r }));
  }

  sqlite
    .prepare(
      `INSERT INTO export_batches (id, format, preset, filters_json, record_count, actor, created_at) VALUES (?,?,?,?,?,'local',?)`,
    )
    .run(batchId, format, preset, JSON.stringify(filters), out.length, nowIso());

  for (const r of rows) {
    sqlite.prepare(`UPDATE leads SET export_batch_id=?, updated_at=? WHERE id=?`).run(batchId, nowIso(), r.id);
  }
  audit("export", null, null, { batchId, count: out.length, preset, format });

  if (format === "json") return c.json({ batchId, count: out.length, data: out });

  const csv = Papa.unparse(out);
  const safe = csv
    .split("\n")
    .map((line) =>
      line
        .split(",")
        .map((cell) => {
          const t = cell.replace(/^"/, "").replace(/"$/, "");
          if (/^[=+\-@]/.test(t)) return `"'${t}`;
          return cell;
        })
        .join(","),
    )
    .join("\n");
  return c.json({ batchId, count: out.length, csv: safe });
});

app.get("/api/views", (c) => {
  const data = sqlite.prepare(`SELECT * FROM saved_views ORDER BY created_at DESC`).all();
  return c.json({ data });
});

app.post("/api/views", async (c) => {
  const body = await c.req.json<{ name: string; filters: Record<string, string> }>();
  const row = {
    id: randomUUID(),
    name: body.name,
    filters_json: JSON.stringify(body.filters ?? {}),
    created_at: nowIso(),
  };
  sqlite
    .prepare(`INSERT INTO saved_views (id, name, filters_json, created_at) VALUES (?,?,?,?)`)
    .run(row.id, row.name, row.filters_json, row.created_at);
  return c.json({ data: row }, 201);
});

app.get("/api/audit", (c) => {
  const data = sqlite.prepare(`SELECT * FROM audit_events ORDER BY created_at DESC LIMIT 100`).all();
  return c.json({ data });
});

const port = Number(process.env.LEAD_RESEARCH_PORT ?? 4177);
console.log(`Lead research API http://127.0.0.1:${port}`);
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" });
