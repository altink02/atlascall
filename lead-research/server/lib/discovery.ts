/**
 * Lawful discovery adapters.
 * PEOPLE mode ≠ business register trade search (plombier, etc.).
 * Official open APIs never invent phones or homeowner status.
 */

export type DiscoveryMode = "people" | "business";

export type DiscoveredCandidate = {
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

type Dirigeant = {
  nom?: string;
  prenoms?: string;
  prenom?: string;
  qualite?: string;
  type_dirigeant?: string;
};

type EntrepriseHit = {
  siren?: string;
  nom_complet?: string;
  nom_raison_sociale?: string;
  date_creation?: string;
  activite_principale?: string;
  etat_administratif?: string;
  categorie_entreprise?: string;
  nature_juridique?: string;
  siege?: {
    adresse?: string;
    code_postal?: string;
    libelle_commune?: string;
    commune?: string;
    latitude?: number;
    longitude?: number;
    departement?: string;
  };
  dirigeants?: Dirigeant[];
};

/** Explicit B2B trade angles — NOT for homeowner/people search. */
export const BUSINESS_TRADE_PRESETS: string[] = [
  "plombier",
  "chauffagiste",
  "electricien",
  "renovation",
  "isolation",
  "couvreur",
];

/** @deprecated use BUSINESS_TRADE_PRESETS — trade keywords find companies, not homeowners. */
export const RESIDENTIAL_QUERY_PRESETS = BUSINESS_TRADE_PRESETS;

export function creationTs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

export function isDirigeantPhysique(d: Dirigeant | undefined): boolean {
  if (!d) return false;
  if (d.type_dirigeant && d.type_dirigeant !== "personne physique") return false;
  const last = (d.nom || "").trim();
  const first = (d.prenoms || d.prenom || "").trim();
  return Boolean(last || first);
}

export function isPersonLikeHit(hit: EntrepriseHit, opts?: { requirePhysique?: boolean }): boolean {
  const cat = (hit.categorie_entreprise || "").toUpperCase();
  if (cat === "GE" || cat === "ETI") return false;
  const d = hit.dirigeants?.[0];
  const physique = isDirigeantPhysique(d);
  if (opts?.requirePhysique && !physique) return false;
  return physique || cat === "PME" || cat === "MI" || !cat;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export type CommuneRef = {
  nom: string;
  code: string;
  codesPostaux: string[];
};

export type ParsedPeopleQuery = {
  raw: string;
  postalCodes: string[];
  propertyTypes: Array<"maison" | "appartement">;
  tokens: string[];
};

function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/** Turn a Google-like free-text box into postal / city / street / property hints. */
export function parsePeopleSearchQuery(q: string | null | undefined): ParsedPeopleQuery {
  const raw = (q ?? "").trim();
  const lower = normalizeText(raw);
  const postalCodes = [...raw.matchAll(/\b(\d{5})\b/g)].map((m) => m[1]!);
  const propertyTypes: Array<"maison" | "appartement"> = [];
  if (/\bmaisons?\b/.test(lower)) propertyTypes.push("maison");
  if (/\bappartements?\b|\bapparts?\b/.test(lower)) propertyTypes.push("appartement");

  let rest = lower;
  for (const pc of postalCodes) rest = rest.replace(pc, " ");
  rest = rest.replace(
    /\b(maisons?|appartements?|apparts?|dept|departement|department|france|rhone|adresse|adresses)\b/g,
    " ",
  );
  const tokens = rest
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t));

  return { raw, postalCodes: [...new Set(postalCodes)], propertyTypes, tokens: [...new Set(tokens)] };
}

function scoreCommune(commune: CommuneRef, parsed: ParsedPeopleQuery): number {
  let score = 0;
  const nom = normalizeText(commune.nom);
  for (const pc of parsed.postalCodes) {
    if (commune.codesPostaux.includes(pc)) score += 100;
  }
  for (const t of parsed.tokens) {
    if (nom === t) score += 80;
    else if (nom.includes(t) || t.includes(nom)) score += 45;
  }
  return score;
}

/** Prefer communes that match the free-text query; fall back to BAN place search. */
export async function focusCommunesForQuery(
  communes: CommuneRef[],
  focusQuery: string | null | undefined,
  departmentCode: string,
): Promise<{ communes: CommuneRef[]; focused: boolean; parsed: ParsedPeopleQuery; matchedBy: string }> {
  const parsed = parsePeopleSearchQuery(focusQuery);
  if (!parsed.raw) {
    return { communes, focused: false, parsed, matchedBy: "all" };
  }

  const scored = communes
    .map((c) => ({ c, score: scoreCommune(c, parsed) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.c.nom.localeCompare(b.c.nom));

  if (scored.length) {
    return {
      communes: scored.map((x) => x.c),
      focused: true,
      parsed,
      matchedBy: "commune_or_postal",
    };
  }

  // Resolve place names via BAN when local name match failed
  try {
    const params = new URLSearchParams({
      q: parsed.raw,
      limit: "12",
      type: "municipality",
    });
    const res = await fetch(`https://api-adresse.data.gouv.fr/search/?${params}`, {
      headers: { Accept: "application/json", "User-Agent": "ChezRelais-LeadResearch/0.3" },
    });
    if (res.ok) {
      const json = (await res.json()) as {
        features?: Array<{ properties?: { citycode?: string; postcode?: string; city?: string } }>;
      };
      const dept = departmentCode.trim();
      const codes = new Set(
        (json.features ?? [])
          .filter((f) => {
            const pc = f.properties?.postcode || "";
            const cc = f.properties?.citycode || "";
            if (!dept) return true;
            return pc.startsWith(dept) || cc.startsWith(dept);
          })
          .map((f) => f.properties?.citycode)
          .filter((c): c is string => Boolean(c))
          .map((c) => c.padStart(5, "0")),
      );
      const matched = communes.filter((c) => codes.has(c.code.padStart(5, "0")));
      if (matched.length) {
        return { communes: matched, focused: true, parsed, matchedBy: "ban_municipality" };
      }
    }
  } catch {
    /* optional */
  }

  // Keep whole department but still apply street/type filters later
  return { communes, focused: false, parsed, matchedBy: "keywords_only" };
}

/** List communes in a department (geo.api.gouv.fr) — for people-zone research. */
export async function listCommunesInDepartment(departmentCode: string): Promise<CommuneRef[]> {
  const dept = departmentCode.trim();
  if (!dept) return [];
  const url = `https://geo.api.gouv.fr/departements/${encodeURIComponent(dept)}/communes?fields=nom,code,codesPostaux&format=json`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "ChezRelais-LeadResearch/0.3" },
  });
  if (!res.ok) throw new Error(`GEO_API_${res.status}`);
  const json = (await res.json()) as Array<{ nom?: string; code?: string; codesPostaux?: string[] }>;
  return json
    .filter((c) => c.code && c.nom)
    .map((c) => ({
      nom: c.nom!,
      code: c.code!,
      codesPostaux: c.codesPostaux ?? [],
    }));
}

// Residential address discovery lives in ./dvf.ts (geo-DVF files). Re-export for callers.
export { discoverResidentialSales, loadDvfDepartmentIndex } from "./dvf.js";
import { discoverResidentialSales, loadDvfDepartmentIndex } from "./dvf.js";

function hitToBusinessCandidate(
  hit: EntrepriseHit,
  opts: { departmentCode?: string; query: string },
): DiscoveredCandidate | null {
  const siren = hit.siren ?? "";
  if (!siren) return null;
  const siege = hit.siege ?? {};
  const dirigeant = hit.dirigeants?.[0];
  const firstName = (dirigeant?.prenoms || dirigeant?.prenom || "").trim();
  const lastName = (dirigeant?.nom || "").trim();
  const companyName = hit.nom_complet || hit.nom_raison_sociale || "Entreprise";
  if (!isDirigeantPhysique(dirigeant) && !firstName && !lastName) return null;
  const fullName =
    firstName || lastName ? `${firstName} ${lastName}`.trim() : companyName;
  const created = hit.date_creation ?? null;
  const naf = hit.activite_principale ?? null;

  return {
    externalLeadId: `siren:${siren}`,
    firstName: firstName || companyName,
    lastName: lastName || "",
    fullName,
    address: siege.adresse ?? null,
    postalCode: siege.code_postal ?? null,
    commune: siege.libelle_commune || siege.commune || null,
    inseeCommuneCode: siege.commune ?? null,
    departmentCode: siege.departement || opts.departmentCode || null,
    latitude: siege.latitude ?? null,
    longitude: siege.longitude ?? null,
    sourceUrl: `https://annuaire-entreprises.data.gouv.fr/entreprise/${siren}`,
    originalSource: "api_recherche_entreprises",
    discoveryChannel: "FR_OPEN_ENTREPRISES",
    researchNotes:
      `BUSINESS register hit (${siren}) query "${opts.query}". NOT a homeowner consumer lead.`,
    tags: ["BUSINESS", "OPEN_DATA", "NOT_B2C_HOMEOWNER"],
    companyCreatedAt: created,
    nafCode: naf,
    isPersonLike: isDirigeantPhysique(dirigeant),
    categorieEntreprise: hit.categorie_entreprise ?? null,
  };
}

async function fetchEntreprisesPage(opts: {
  q: string;
  departmentCode?: string;
  page: number;
  perPage: number;
  individualEntrepreneursOnly?: boolean;
}): Promise<{ results: EntrepriseHit[]; totalPages: number }> {
  const params = new URLSearchParams({
    q: opts.q,
    per_page: String(opts.perPage),
    page: String(opts.page),
    etat_administratif: "A",
  });
  if (opts.departmentCode) params.set("departement", opts.departmentCode);
  if (opts.individualEntrepreneursOnly) params.set("est_entrepreneur_individuel", "true");

  const url = `https://recherche-entreprises.api.gouv.fr/search?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "ChezRelais-LeadResearch/0.3 (local research; lawful open-data)",
    },
  });
  if (!res.ok) throw new Error(`ENTREPRISES_API_${res.status}`);
  const json = (await res.json()) as { results?: EntrepriseHit[]; total_pages?: number };
  return { results: json.results ?? [], totalPages: Math.max(1, json.total_pages ?? 1) };
}

/** BUSINESS mode only — company register. Do not use for homeowner search. */
export async function discoverEntreprises(opts: {
  q: string;
  departmentCode?: string;
  limit?: number;
  maxPages?: number;
  preferNewest?: boolean;
  individualEntrepreneursOnly?: boolean;
  personLikeOnly?: boolean;
}): Promise<DiscoveredCandidate[]> {
  const limit = Math.min(500, Math.max(1, opts.limit ?? 50));
  const maxPages = Math.min(40, Math.max(1, opts.maxPages ?? 4));
  const preferNewest = opts.preferNewest !== false;
  const personLikeOnly = opts.personLikeOnly !== false;
  const seen = new Set<string>();
  const collected: EntrepriseHit[] = [];

  for (let page = 1; page <= maxPages; page++) {
    const { results, totalPages } = await fetchEntreprisesPage({
      q: opts.q,
      departmentCode: opts.departmentCode,
      page,
      perPage: 25,
      individualEntrepreneursOnly: opts.individualEntrepreneursOnly,
    });
    for (const hit of results) {
      if (!hit.siren || seen.has(hit.siren)) continue;
      if (personLikeOnly && !isPersonLikeHit(hit, { requirePhysique: true })) continue;
      seen.add(hit.siren);
      collected.push(hit);
    }
    await sleep(220);
    if (page >= totalPages) break;
    if (collected.length >= limit * 2) break;
  }

  if (preferNewest) {
    collected.sort((a, b) => creationTs(b.date_creation) - creationTs(a.date_creation));
  }

  const out: DiscoveredCandidate[] = [];
  for (const hit of collected.slice(0, limit)) {
    const cand = hitToBusinessCandidate(hit, {
      departmentCode: opts.departmentCode,
      query: opts.q,
    });
    if (cand) out.push(cand);
  }
  return out;
}

export async function discoverMultiQuery(opts: {
  queries: string[];
  departmentCode?: string;
  limitPerQuery?: number;
  maxPagesPerQuery?: number;
  preferNewest?: boolean;
  individualEntrepreneursOnly?: boolean;
  personLikeOnly?: boolean;
  maxTotal?: number;
  onProgress?: (p: {
    query: string;
    index: number;
    total: number;
    foundSoFar: number;
  }) => void | Promise<void>;
}): Promise<DiscoveredCandidate[]> {
  const queries = opts.queries.map((q) => q.trim()).filter(Boolean);
  const maxTotal = Math.min(2000, Math.max(1, opts.maxTotal ?? 400));
  const bySiren = new Map<string, DiscoveredCandidate>();

  for (let i = 0; i < queries.length; i++) {
    const q = queries[i]!;
    await opts.onProgress?.({
      query: q,
      index: i + 1,
      total: queries.length,
      foundSoFar: bySiren.size,
    });
    const batch = await discoverEntreprises({
      q,
      departmentCode: opts.departmentCode,
      limit: opts.limitPerQuery ?? 40,
      maxPages: opts.maxPagesPerQuery ?? 3,
      preferNewest: opts.preferNewest,
      individualEntrepreneursOnly: opts.individualEntrepreneursOnly,
      personLikeOnly: opts.personLikeOnly,
    });
    for (const c of batch) {
      if (!bySiren.has(c.externalLeadId)) bySiren.set(c.externalLeadId, c);
      if (bySiren.size >= maxTotal) break;
    }
    if (bySiren.size >= maxTotal) break;
    await sleep(300);
  }

  const all = [...bySiren.values()];
  all.sort((a, b) => creationTs(b.companyCreatedAt) - creationTs(a.companyCreatedAt));
  return all.slice(0, maxTotal);
}

/**
 * PEOPLE mode: walk communes in a department, pull residential sale addresses (DVF).
 * By default runs until every commune is searched (untilComplete=true).
 * Checkpoints via onProgress; persist each commune via onCandidates.
 */
export async function discoverPeopleInDepartment(opts: {
  departmentCode: string;
  /** Free-text like Google: city, postal, street, maison/appartement. */
  focusQuery?: string | null;
  /** When true (default), search every remaining commune — never stop early. */
  untilComplete?: boolean;
  maxCommunes?: number;
  perCommuneLimit?: number;
  startIndex?: number;
  delayMs?: number;
  shouldCancel?: () => boolean;
  onProgress?: (p: {
    communeIndex: number;
    communeTotal: number;
    communeName: string;
    communeCode: string;
    foundSoFar: number;
    status: string;
    focusQuery?: string;
    matchedBy?: string;
  }) => void | Promise<void>;
  onCandidates?: (
    batch: DiscoveredCandidate[],
    meta: { communeIndex: number; communeTotal: number; communeName: string },
  ) => void | Promise<void>;
}): Promise<{
  candidates: DiscoveredCandidate[];
  communesTotal: number;
  nextIndex: number;
  cancelled: boolean;
  focused: boolean;
  matchedBy: string;
}> {
  await opts.onProgress?.({
    communeIndex: opts.startIndex ?? 0,
    communeTotal: 0,
    communeName: "Loading property data…",
    communeCode: "",
    foundSoFar: 0,
    status: "loading_dvf",
    focusQuery: opts.focusQuery ?? undefined,
  });
  const index = await loadDvfDepartmentIndex(opts.departmentCode);
  const allCommunes = await listCommunesInDepartment(opts.departmentCode);
  const focused = await focusCommunesForQuery(allCommunes, opts.focusQuery, opts.departmentCode);
  const communes = focused.communes;
  const start = Math.max(0, opts.startIndex ?? 0);
  const untilComplete = opts.untilComplete !== false;
  const remaining = communes.length - start;
  const take = untilComplete
    ? remaining
    : Math.min(remaining, Math.max(1, opts.maxCommunes ?? remaining));
  const slice = communes.slice(start, start + take);
  const byId = new Map<string, DiscoveredCandidate>();
  let i = 0;
  let cancelled = false;
  // Local file index is fast — keep a small delay only for UI breathing room
  const delay = Math.max(20, Math.min(opts.delayMs ?? 80, 200));
  // Dig deeper when the user named a place / street
  const baseLimit = opts.perCommuneLimit ?? 15;
  const perLimit = focused.focused ? Math.min(80, Math.max(baseLimit * 3, 40)) : baseLimit;
  const streetTokens = focused.parsed.tokens.filter((t) => {
    // Drop tokens that already named the focused communes
    if (!focused.focused) return true;
    return !communes.some((c) => {
      const nom = normalizeText(c.nom);
      return nom === t || nom.includes(t) || t.includes(nom);
    });
  });

  await opts.onProgress?.({
    communeIndex: start,
    communeTotal: communes.length,
    communeName: focused.focused
      ? `Focused: ${communes
          .slice(0, 3)
          .map((c) => c.nom)
          .join(", ")}${communes.length > 3 ? "…" : ""}`
      : "Whole department",
    communeCode: "",
    foundSoFar: 0,
    status: "focused",
    focusQuery: opts.focusQuery ?? undefined,
    matchedBy: focused.matchedBy,
  });

  for (const commune of slice) {
    if (opts.shouldCancel?.()) {
      cancelled = true;
      break;
    }
    i++;
    const absoluteIndex = start + i;
    await opts.onProgress?.({
      communeIndex: absoluteIndex,
      communeTotal: communes.length,
      communeName: commune.nom,
      communeCode: commune.code,
      foundSoFar: byId.size,
      status: "fetching",
      focusQuery: opts.focusQuery ?? undefined,
      matchedBy: focused.matchedBy,
    });

    const postal = commune.codesPostaux[0];
    try {
      const batch = await discoverResidentialSales({
        departmentCode: opts.departmentCode,
        communeCode: commune.code,
        postalCode: postal,
        limit: perLimit,
        index,
        propertyTypes: focused.parsed.propertyTypes,
        streetTokens,
      });
      for (const c of batch) {
        if (!byId.has(c.externalLeadId)) byId.set(c.externalLeadId, c);
      }
      await opts.onCandidates?.(batch, {
        communeIndex: absoluteIndex,
        communeTotal: communes.length,
        communeName: commune.nom,
      });
    } catch {
      await opts.onProgress?.({
        communeIndex: absoluteIndex,
        communeTotal: communes.length,
        communeName: commune.nom,
        communeCode: commune.code,
        foundSoFar: byId.size,
        status: "dvf_skip",
        focusQuery: opts.focusQuery ?? undefined,
      });
    }
    await sleep(delay);
  }

  return {
    candidates: [...byId.values()],
    communesTotal: communes.length,
    nextIndex: start + i,
    cancelled,
    focused: focused.focused,
    matchedBy: focused.matchedBy,
  };
}

export async function geocodeBan(query: string): Promise<{
  label: string | null;
  postalCode: string | null;
  commune: string | null;
  insee: string | null;
  lat: number | null;
  lon: number | null;
  source: string;
} | null> {
  const params = new URLSearchParams({ q: query, limit: "1" });
  const res = await fetch(`https://api-adresse.data.gouv.fr/search/?${params}`, {
    headers: { Accept: "application/json", "User-Agent": "ChezRelais-LeadResearch/0.3" },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    features?: Array<{
      properties?: {
        label?: string;
        postcode?: string;
        city?: string;
        citycode?: string;
      };
      geometry?: { coordinates?: [number, number] };
    }>;
  };
  const f = json.features?.[0];
  if (!f) return null;
  const [lon, lat] = f.geometry?.coordinates ?? [null, null];
  return {
    label: f.properties?.label ?? null,
    postalCode: f.properties?.postcode ?? null,
    commune: f.properties?.city ?? null,
    insee: f.properties?.citycode ?? null,
    lat: lat ?? null,
    lon: lon ?? null,
    source: "ban_api_adresse",
  };
}
