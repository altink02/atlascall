/**
 * geo-DVF department files from data.gouv (cached locally).
 * Residential addresses only — NEVER contains phone numbers.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import Papa from "papaparse";

export type DvfCandidate = {
  externalLeadId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  address: string | null;
  postalCode: string | null;
  commune: string | null;
  inseeCommuneCode: string | null;
  departmentCode: string | null;
  latitude: number | null;
  longitude: number | null;
  sourceUrl: string | null;
  originalSource: string;
  discoveryChannel: string;
  researchNotes: string;
  tags: string[];
  companyCreatedAt: string | null;
  nafCode: string | null;
  isPersonLike: boolean;
  categorieEntreprise: string | null;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dvfCacheDir = path.resolve(__dirname, "../../data/dvf-cache");

type DvfHit = {
  id_mutation?: string;
  date_mutation?: string;
  adresse_numero?: string | number;
  adresse_nom_voie?: string;
  code_postal?: string;
  nom_commune?: string;
  code_commune?: string;
  code_departement?: string;
  type_local?: string;
  longitude?: number | string;
  latitude?: number | string;
};

export type DvfIndex = {
  byCommune: Map<string, DvfHit[]>;
  departmentCode: string;
  year: string;
};

const memory = new Map<string, DvfIndex>();

function toCandidate(h: DvfHit, departmentCode: string): DvfCandidate | null {
  const t = (h.type_local || "").toLowerCase();
  if (!t.includes("maison") && !t.includes("appartement")) return null;
  const num =
    h.adresse_numero != null && String(h.adresse_numero) !== "nan" ? String(h.adresse_numero) : "";
  const voie = (h.adresse_nom_voie || "").trim();
  const address = [num, voie].filter(Boolean).join(" ").trim() || null;
  const postal = h.code_postal ? String(h.code_postal).replace(/\D/g, "").padStart(5, "0") : null;
  const commune = h.nom_commune || null;
  const id = h.id_mutation || `${postal}:${commune}:${address}:${h.date_mutation}`;
  const lat = h.latitude != null && h.latitude !== "" ? Number(h.latitude) : NaN;
  const lon = h.longitude != null && h.longitude !== "" ? Number(h.longitude) : NaN;

  return {
    externalLeadId: `dvf:${id}:${address ?? ""}`,
    firstName: "Occupant",
    lastName: commune || "inconnu",
    fullName: address ? `Occupant — ${address}` : `Occupant — ${commune || "adresse"}`,
    address,
    postalCode: postal,
    commune,
    inseeCommuneCode: h.code_commune ? String(h.code_commune).padStart(5, "0") : null,
    departmentCode: h.code_departement ? String(h.code_departement) : departmentCode,
    latitude: Number.isFinite(lat) ? lat : null,
    longitude: Number.isFinite(lon) ? lon : null,
    sourceUrl: null,
    originalSource: "geo_dvf_data_gouv",
    discoveryChannel: "FR_DVF_PEOPLE",
    researchNotes:
      `Residential sale address (geo-DVF ${h.date_mutation ?? "n/a"}, ${h.type_local ?? "n/a"}). ` +
      `Open data has NO phone. Use Import CSV for phones.`,
    tags: ["PEOPLE", "DVF", "ADDRESS_ONLY", "NO_PHONE_IN_SOURCE"],
    companyCreatedAt: h.date_mutation ?? null,
    nafCode: null,
    isPersonLike: true,
    categorieEntreprise: null,
  };
}

async function downloadYear(departmentCode: string, year: string): Promise<string> {
  fs.mkdirSync(dvfCacheDir, { recursive: true });
  const outPath = path.join(dvfCacheDir, `${departmentCode}-${year}.csv`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) return outPath;

  const url = `https://files.data.gouv.fr/geo-dvf/latest/csv/${year}/departements/${departmentCode}.csv.gz`;
  const res = await fetch(url, {
    headers: { "User-Agent": "ChezRelais-LeadResearch/0.3" },
  });
  if (!res.ok) throw new Error(`DVF_DOWNLOAD_${res.status}`);
  const csv = zlib.gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8");
  fs.writeFileSync(outPath, csv, "utf8");
  return outPath;
}

export async function loadDvfDepartmentIndex(departmentCode: string): Promise<DvfIndex> {
  const dept = departmentCode.trim();
  const hit = memory.get(dept);
  if (hit) return hit;

  let year = "2024";
  let filePath: string;
  try {
    filePath = await downloadYear(dept, year);
  } catch {
    year = "2023";
    filePath = await downloadYear(dept, year);
  }

  const parsed = Papa.parse<DvfHit>(fs.readFileSync(filePath, "utf8"), {
    header: true,
    skipEmptyLines: true,
  });
  const byCommune = new Map<string, DvfHit[]>();
  for (const row of parsed.data) {
    const t = (row.type_local || "").toLowerCase();
    if (!t.includes("maison") && !t.includes("appartement")) continue;
    const code = row.code_commune ? String(row.code_commune).padStart(5, "0") : "";
    if (!code) continue;
    const list = byCommune.get(code) ?? [];
    list.push(row);
    byCommune.set(code, list);
  }

  const index = { byCommune, departmentCode: dept, year };
  memory.set(dept, index);
  return index;
}

function normalizeStreet(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

export async function discoverResidentialSales(opts: {
  departmentCode: string;
  communeCode?: string;
  postalCode?: string;
  limit?: number;
  index?: DvfIndex;
  propertyTypes?: Array<"maison" | "appartement">;
  streetTokens?: string[];
}): Promise<DvfCandidate[]> {
  const limit = Math.min(100, Math.max(1, opts.limit ?? 20));
  const dept = opts.departmentCode.trim();
  if (!dept) return [];
  const index = opts.index ?? (await loadDvfDepartmentIndex(dept));
  const code = opts.communeCode ? String(opts.communeCode).padStart(5, "0") : "";
  let rows = code ? [...(index.byCommune.get(code) ?? [])] : [];

  if (!rows.length && opts.postalCode) {
    for (const list of index.byCommune.values()) {
      for (const r of list) {
        if (String(r.code_postal) === String(opts.postalCode)) rows.push(r);
      }
    }
  }

  if (opts.propertyTypes?.length) {
    rows = rows.filter((r) => {
      const t = (r.type_local || "").toLowerCase();
      return opts.propertyTypes!.some((p) => t.includes(p));
    });
  }

  const streetTokens = (opts.streetTokens ?? []).map(normalizeStreet).filter((t) => t.length >= 2);
  if (streetTokens.length) {
    const matched = rows.filter((r) => {
      const voie = normalizeStreet(r.adresse_nom_voie || "");
      return streetTokens.some((t) => voie.includes(t));
    });
    // Prefer street matches; if none, keep commune rows so search still finds addresses
    if (matched.length) rows = matched;
  }

  rows.sort((a, b) => String(b.date_mutation || "").localeCompare(String(a.date_mutation || "")));

  const out: DvfCandidate[] = [];
  const seen = new Set<string>();
  for (const h of rows) {
    const cand = toCandidate(h, dept);
    if (!cand || seen.has(cand.externalLeadId)) continue;
    seen.add(cand.externalLeadId);
    out.push(cand);
    if (out.length >= limit) break;
  }
  return out;
}
