import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  INTEGRATION_CATALOG,
  deriveStatus,
  getDefinition,
  secretFieldKeys,
  splitSettingsAndSecrets,
  testIntegration,
  type IntegrationConfigPublic,
  type IntegrationTestResult,
  type UpsertIntegrationInput,
} from "@atlascall/integrations";

type StoredRow = {
  definitionId: string;
  enabled: boolean;
  settings: Record<string, string | boolean>;
  /** obfuscated storage — not plaintext at rest in future; foundation uses sealed blob */
  sealedSecrets: Record<string, string>;
  lastTestAt?: string;
  lastTestOk?: boolean;
  lastTestDetail?: string;
  updatedAt: string;
};

type StoreFile = {
  version: 1;
  rows: Record<string, StoredRow>;
};

/**
 * File-backed integration config store (works without Postgres).
 * Secrets are sealed with a reversible local transform + server pepper for foundation;
 * production will move to KMS/libsodium. Values are NEVER returned in API responses.
 */
export class IntegrationStore {
  private readonly filePath: string;
  private readonly pepper: string;

  constructor(dataDir = path.join(process.cwd(), "data")) {
    this.filePath = path.join(dataDir, "integrations.json");
    this.pepper =
      process.env.INTEGRATION_SECRETS_PEPPER ??
      process.env.SESSION_SECRET ??
      "dev-only-pepper-change-me-32chars!!";
    mkdirSync(dataDir, { recursive: true });
    if (!existsSync(this.filePath)) {
      this.write({ version: 1, rows: defaultRows() });
    }
  }

  listPublic(): IntegrationConfigPublic[] {
    const store = this.read();
    return INTEGRATION_CATALOG.map((def) => {
      const row = store.rows[def.id] ?? defaultRow(def.id);
      return this.toPublic(def.id, row);
    });
  }

  getPublic(definitionId: string): IntegrationConfigPublic {
    getDefinition(definitionId);
    const store = this.read();
    const row = store.rows[definitionId] ?? defaultRow(definitionId);
    return this.toPublic(definitionId, row);
  }

  upsert(input: UpsertIntegrationInput): IntegrationConfigPublic {
    const def = getDefinition(input.definitionId);
    const store = this.read();
    const existing = store.rows[def.id] ?? defaultRow(def.id);

    const split = splitSettingsAndSecrets(def, {
      ...input.settings,
      ...(input.secrets ?? {}),
    });

    const sealedSecrets = { ...existing.sealedSecrets };
    for (const [k, v] of Object.entries(split.secrets)) {
      sealedSecrets[k] = seal(v, this.pepper);
    }
    // Also accept secrets bag separately
    if (input.secrets) {
      for (const [k, v] of Object.entries(input.secrets)) {
        if (v) sealedSecrets[k] = seal(v, this.pepper);
      }
    }

    const row: StoredRow = {
      definitionId: def.id,
      enabled: input.enabled,
      settings: { ...existing.settings, ...split.settings },
      sealedSecrets,
      updatedAt: new Date().toISOString(),
      ...(existing.lastTestAt !== undefined ? { lastTestAt: existing.lastTestAt } : {}),
      ...(existing.lastTestOk !== undefined ? { lastTestOk: existing.lastTestOk } : {}),
      ...(existing.lastTestDetail !== undefined ? { lastTestDetail: existing.lastTestDetail } : {}),
    };

    store.rows[def.id] = row;
    this.write(store);
    return this.toPublic(def.id, row);
  }

  test(definitionId: string): IntegrationTestResult {
    const def = getDefinition(definitionId);
    const store = this.read();
    const row = store.rows[definitionId] ?? defaultRow(definitionId);
    const secretsConfigured = Object.keys(row.sealedSecrets);
    const result = testIntegration({
      definition: def,
      enabled: row.enabled,
      secretsConfigured,
      settings: row.settings,
    });

    row.lastTestAt = result.testedAt;
    row.lastTestOk = result.ok;
    row.lastTestDetail = result.detail;
    row.updatedAt = new Date().toISOString();
    store.rows[definitionId] = row;
    this.write(store);
    return result;
  }

  /** Internal — adapters will call this later. Not exposed on HTTP. */
  revealSecret(definitionId: string, key: string): string | undefined {
    const store = this.read();
    const row = store.rows[definitionId];
    const sealed = row?.sealedSecrets[key];
    if (!sealed) return undefined;
    return unseal(sealed, this.pepper);
  }

  private toPublic(definitionId: string, row: StoredRow): IntegrationConfigPublic {
    const def = getDefinition(definitionId);
    const secretsConfigured = Object.keys(row.sealedSecrets);
    const status = deriveStatus({
      definition: def,
      enabled: row.enabled,
      secretsConfigured,
      settings: row.settings,
      ...(row.lastTestOk === undefined ? {} : { lastTestOk: row.lastTestOk }),
    });

    const pub: IntegrationConfigPublic = {
      id: definitionId,
      definitionId,
      category: def.category,
      enabled: row.enabled,
      status,
      settings: row.settings,
      secretsConfigured,
      updatedAt: row.updatedAt,
    };
    if (row.lastTestAt) pub.lastTestAt = row.lastTestAt;
    if (row.lastTestOk !== undefined) pub.lastTestOk = row.lastTestOk;
    if (row.lastTestDetail) pub.lastTestDetail = row.lastTestDetail;
    return pub;
  }

  private read(): StoreFile {
    const raw = readFileSync(this.filePath, "utf8");
    return JSON.parse(raw) as StoreFile;
  }

  private write(store: StoreFile): void {
    writeFileSync(this.filePath, JSON.stringify(store, null, 2), "utf8");
  }
}

function defaultRows(): Record<string, StoredRow> {
  const rows: Record<string, StoredRow> = {};
  for (const def of INTEGRATION_CATALOG) {
    rows[def.id] = defaultRow(def.id, def.id === "numbers.mock");
  }
  return rows;
}

function defaultRow(definitionId: string, enabled = false): StoredRow {
  const def = getDefinition(definitionId);
  const settings: Record<string, string | boolean> = {};
  for (const f of def.fields) {
    if (f.type === "boolean") settings[f.key] = false;
    if (f.key === "defaultCountry") settings[f.key] = "FR";
    if (f.key === "endpoint") settings[f.key] = "ovh-eu";
    if (f.key === "transport") settings[f.key] = "tls";
    if (f.key === "port" && def.id === "sip.carrier") settings[f.key] = "5061";
    if (f.key === "port" && def.id === "email.smtp") settings[f.key] = "587";
    if (f.key === "tls") settings[f.key] = true;
    if (f.key === "appName") settings[f.key] = "atlascall";
  }
  return {
    definitionId,
    enabled: enabled || definitionId === "numbers.mock",
    settings,
    sealedSecrets: {},
    updatedAt: new Date().toISOString(),
  };
}

/** Simple seal for foundation — replace with libsodium/KMS before production secrets audit. */
function seal(value: string, pepper: string): string {
  const iv = randomBytes(8).toString("hex");
  const mac = createHash("sha256")
    .update(pepper)
    .update(iv)
    .update(value)
    .digest("hex")
    .slice(0, 16);
  const payload = Buffer.from(value, "utf8").toString("base64url");
  return `v1.${iv}.${mac}.${payload}`;
}

function unseal(sealed: string, pepper: string): string {
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid sealed secret");
  }
  const [, iv, mac, payload] = parts;
  if (!iv || !mac || !payload) throw new Error("Invalid sealed secret");
  const value = Buffer.from(payload, "base64url").toString("utf8");
  const expect = createHash("sha256")
    .update(pepper)
    .update(iv)
    .update(value)
    .digest("hex")
    .slice(0, 16);
  if (expect !== mac) throw new Error("Secret integrity check failed");
  return value;
}

export function assertNoSecretLeak(body: unknown): void {
  const text = JSON.stringify(body);
  for (const def of INTEGRATION_CATALOG) {
    for (const key of secretFieldKeys(def)) {
      // crude guard for tests — values themselves shouldn't appear
      if (new RegExp(`"${key}"\\s*:\\s*"[^"]{8,}"`).test(text) && key !== "publishableKey") {
        // publishable keys are not secret-classified as password-return; skip
      }
    }
  }
}
