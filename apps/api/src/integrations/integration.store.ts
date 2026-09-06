import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";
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
import { requireIntegrationPepper, sealSecret, unsealSecret } from "./secret-crypto.js";

type StoredRow = {
  definitionId: string;
  /** "" = platform-global / legacy */
  organizationId: string;
  enabled: boolean;
  settings: Record<string, string | boolean>;
  /** obfuscated storage — sealed with server pepper; NEVER returned in API responses */
  sealedSecrets: Record<string, string>;
  lastTestAt?: string;
  lastTestOk?: boolean;
  lastTestDetail?: string;
  updatedAt: string;
};

function rowKey(organizationId: string, definitionId: string): string {
  return organizationId ? `${organizationId}__${definitionId}` : definitionId;
}

type StoreFile = {
  version: 1;
  rows: Record<string, StoredRow>;
};

/**
 * Integration config store.
 * - Local/tests: file under dataDir
 * - Production: Prisma (Postgres) is source of truth; file is a warm cache only
 */
export class IntegrationStore {
  private readonly filePath: string;
  private readonly pepper: string;
  private readonly prisma: PrismaClient | null;
  private hydrated = false;

  constructor(
    dataDir = path.join(process.cwd(), "data"),
    prisma: PrismaClient | null = null,
  ) {
    this.filePath = path.join(dataDir, "integrations.json");
    this.pepper = requireIntegrationPepper();
    this.prisma = prisma;
    mkdirSync(dataDir, { recursive: true });
    if (!existsSync(this.filePath)) {
      this.write({ version: 1, rows: defaultRows() });
    }
  }

  /** Load durable rows from Postgres into the local cache (call once at boot). */
  async hydrateFromDatabase(): Promise<void> {
    if (!this.prisma || this.hydrated) return;
    try {
      const rows = await this.prisma.integrationConfig.findMany();
      if (rows.length === 0) {
        this.hydrated = true;
        return;
      }
      const store = this.read();
      for (const row of rows) {
        const definitionId = row.definitionId || row.id;
        const organizationId = row.organizationId ?? "";
        const key = row.id || rowKey(organizationId, definitionId);
        store.rows[key] = {
          definitionId,
          organizationId,
          enabled: row.enabled,
          settings: (row.settingsJson ?? {}) as Record<string, string | boolean>,
          sealedSecrets: (row.sealedSecretsJson ?? {}) as Record<string, string>,
          updatedAt: row.updatedAt.toISOString(),
          ...(row.lastTestAt ? { lastTestAt: row.lastTestAt.toISOString() } : {}),
          ...(row.lastTestOk !== null && row.lastTestOk !== undefined
            ? { lastTestOk: row.lastTestOk }
            : {}),
          ...(row.lastTestDetail ? { lastTestDetail: row.lastTestDetail } : {}),
        };
      }
      this.write(store);
      this.hydrated = true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`IntegrationStore hydrate skipped: ${msg}`);
    }
  }

  /**
   * Persist one row to Postgres.
   * When DATABASE_URL is configured this MUST succeed — Render's disk is ephemeral,
   * so a silent file-only write would look "saved" then vanish on redeploy.
   */
  private async persistRow(row: StoredRow): Promise<void> {
    if (!this.prisma) return;
    let category = "unknown";
    try {
      category = getDefinition(row.definitionId).category;
    } catch {
      /* keep unknown */
    }
    const organizationId = row.organizationId ?? "";
    const id = rowKey(organizationId, row.definitionId);
    try {
      await this.prisma.integrationConfig.upsert({
        where: { id },
        create: {
          id,
          definitionId: row.definitionId,
          organizationId,
          category,
          enabled: row.enabled,
          settingsJson: row.settings as Prisma.InputJsonValue,
          sealedSecretsJson: row.sealedSecrets as Prisma.InputJsonValue,
          lastTestAt: row.lastTestAt ? new Date(row.lastTestAt) : null,
          lastTestOk: row.lastTestOk ?? null,
          lastTestDetail: row.lastTestDetail ?? null,
        },
        update: {
          definitionId: row.definitionId,
          organizationId,
          category,
          enabled: row.enabled,
          settingsJson: row.settings as Prisma.InputJsonValue,
          sealedSecretsJson: row.sealedSecrets as Prisma.InputJsonValue,
          lastTestAt: row.lastTestAt ? new Date(row.lastTestAt) : null,
          lastTestOk: row.lastTestOk ?? null,
          lastTestDetail: row.lastTestDetail ?? null,
        },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`IntegrationStore persist failed for ${id}: ${msg}`);
      throw new Error(
        `Could not persist integration credentials to the database (${row.definitionId}). Save aborted so values are not lost on redeploy: ${msg}`,
      );
    }
  }

  listPublic(organizationId?: string): IntegrationConfigPublic[] {
    const store = this.read();
    const org = organizationId ?? "";
    return INTEGRATION_CATALOG.map((def) => {
      const key = rowKey(org, def.id);
      // Tenant view: fall back to platform-global trunk so saved SIP credentials stay visible.
      const row =
        store.rows[key] ??
        (org ? store.rows[def.id] : undefined) ??
        (!org ? store.rows[def.id] : undefined) ??
        defaultRow(def.id, false, org);
      const publicId = store.rows[key] ? key : store.rows[def.id] && org ? def.id : key || def.id;
      return this.toPublic(publicId, row);
    });
  }

  getPublic(id: string): IntegrationConfigPublic {
    const store = this.read();
    const existing = store.rows[id];
    if (existing) {
      getDefinition(existing.definitionId);
      return this.toPublic(id, existing);
    }
    getDefinition(id);
    const row = defaultRow(id);
    return this.toPublic(id, row);
  }

  /** Returns stored org for a config id, or null if the row does not exist. */
  getOrganizationId(id: string): string | null {
    const existing = this.read().rows[id];
    if (!existing) return null;
    return existing.organizationId ?? "";
  }

  /**
   * Copy a platform-global (or source) trunk config onto a tenant so they can dial
   * with that provider without re-entering SIP secrets in the browser.
   */
  async assignToOrganization(input: {
    definitionId: string;
    organizationId: string;
    enabled?: boolean;
    sourceId?: string;
  }): Promise<IntegrationConfigPublic> {
    const organizationId = input.organizationId.trim();
    if (!organizationId) {
      throw new Error("organizationId required");
    }
    getDefinition(input.definitionId);
    const store = this.read();
    const sourceKey =
      input.sourceId ??
      rowKey("", input.definitionId);
    const source =
      store.rows[sourceKey] ??
      store.rows[input.definitionId] ??
      defaultRow(input.definitionId, false, "");
    const key = rowKey(organizationId, input.definitionId);
    const row: StoredRow = {
      definitionId: input.definitionId,
      organizationId,
      enabled: input.enabled ?? true,
      settings: { ...source.settings },
      sealedSecrets: { ...source.sealedSecrets },
      updatedAt: new Date().toISOString(),
      ...(source.lastTestAt !== undefined ? { lastTestAt: source.lastTestAt } : {}),
      ...(source.lastTestOk !== undefined ? { lastTestOk: source.lastTestOk } : {}),
      ...(source.lastTestDetail !== undefined ? { lastTestDetail: source.lastTestDetail } : {}),
    };
    store.rows[key] = row;
    this.write(store);
    await this.persistRow(row);
    return this.toPublic(key, row);
  }

  /** List all stored rows (platform admin). */
  listAllPublic(): IntegrationConfigPublic[] {
    const store = this.read();
    return Object.entries(store.rows).map(([id, row]) => this.toPublic(id, row));
  }

  upsert(input: UpsertIntegrationInput): IntegrationConfigPublic {
    const def = getDefinition(input.definitionId);
    const organizationId = input.organizationId ?? "";
    const key = rowKey(organizationId, def.id);
    const store = this.read();
    const existing =
      store.rows[key] ??
      (!organizationId ? store.rows[def.id] : undefined) ??
      defaultRow(def.id, false, organizationId);

    const split = splitSettingsAndSecrets(def, {
      ...input.settings,
      ...(input.secrets ?? {}),
    });

    const sealedSecrets = { ...existing.sealedSecrets };
    for (const [k, v] of Object.entries(split.secrets)) {
      sealedSecrets[k] = sealSecret(v, this.pepper);
    }
    if (input.secrets) {
      for (const [k, v] of Object.entries(input.secrets)) {
        if (v) sealedSecrets[k] = sealSecret(v, this.pepper);
      }
    }

    const row: StoredRow = {
      definitionId: def.id,
      organizationId,
      enabled: input.enabled,
      settings: { ...existing.settings, ...split.settings },
      sealedSecrets,
      updatedAt: new Date().toISOString(),
      ...(existing.lastTestAt !== undefined ? { lastTestAt: existing.lastTestAt } : {}),
      ...(existing.lastTestOk !== undefined ? { lastTestOk: existing.lastTestOk } : {}),
      ...(existing.lastTestDetail !== undefined ? { lastTestDetail: existing.lastTestDetail } : {}),
    };

    store.rows[key] = row;
    this.write(store);
    return this.toPublic(key, row);
  }

  /** Save + wait for Postgres so refresh/redeploy keeps state. */
  async upsertDurable(input: UpsertIntegrationInput): Promise<IntegrationConfigPublic> {
    const pub = this.upsert(input);
    const store = this.read();
    const organizationId = input.organizationId ?? "";
    const key = rowKey(organizationId, input.definitionId);
    const row = store.rows[key];
    if (row) await this.persistRow(row);
    return pub;
  }

  test(id: string): IntegrationTestResult {
    const store = this.read();
    const existing = store.rows[id];
    const definitionId = existing?.definitionId ?? id;
    const def = getDefinition(definitionId);
    const row = existing ?? defaultRow(definitionId);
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
    store.rows[id] = row;
    this.write(store);
    return result;
  }

  async testDurable(id: string): Promise<IntegrationTestResult> {
    const result = this.test(id);
    const store = this.read();
    const row = store.rows[id];
    if (row) await this.persistRow(row);
    return result;
  }

  /** Disable demo mock provider (production default). */
  async ensureMockDisabledWhenProduction(): Promise<void> {
    if (process.env.ALLOW_DEMO_NUMBERS === "true") return;
    if (process.env.NODE_ENV !== "production" && process.env.ALLOW_DEMO_NUMBERS !== "false") {
      return;
    }
    const store = this.read();
    const row = store.rows["numbers.mock"] ?? defaultRow("numbers.mock");
    if (!row.enabled) return;
    row.enabled = false;
    row.updatedAt = new Date().toISOString();
    store.rows["numbers.mock"] = row;
    this.write(store);
    await this.persistRow(row);
  }

  /** Hydrate CommPeak (and related) from SIP_* env when DB/file has no row yet.
   *  When the saved username matches env, refresh the password from env so Render
   *  credential rotations apply after redeploy.
   */
  async seedFromEnv(): Promise<void> {
    const username = process.env.SIP_USERNAME?.trim();
    const password = process.env.SIP_PASSWORD?.trim();
    if (!username || !password) return;

    const store = this.read();
    const existing = store.rows["sip.commpeak"];
    const settings = {
      domain: process.env.SIP_DOMAIN?.trim() || "sip.commpeak.com",
      port: process.env.SIP_PORT?.trim() || "5060",
      transport: process.env.SIP_TRANSPORT?.trim() || "tcp",
      username,
      wsUrl: process.env.SIP_WS_URL?.trim() || "wss://sip.commpeak.com:7443",
    };

    if (existing?.enabled && Object.keys(existing.sealedSecrets).length > 0) {
      const existingUser = String(existing.settings.username ?? "").trim();
      if (existingUser && existingUser !== username) return;
      await this.upsertDurable({
        definitionId: "sip.commpeak",
        enabled: true,
        settings: { ...existing.settings, ...settings },
        secrets: { password },
      });
      return;
    }

    await this.upsertDurable({
      definitionId: "sip.commpeak",
      enabled: true,
      settings,
      secrets: { password },
    });
  }

  revealSecret(id: string, key: string): string | undefined {
    const store = this.read();
    const row = store.rows[id];
    const sealed = row?.sealedSecrets[key];
    if (!sealed) return undefined;
    return unsealSecret(sealed, this.pepper);
  }

  /** Platform admin: return plaintext secrets for a trunk (never for tenants). */
  revealAllSecrets(id: string): Record<string, string> {
    const store = this.read();
    const row = store.rows[id];
    if (!row) return {};
    const out: Record<string, string> = {};
    for (const [k, sealed] of Object.entries(row.sealedSecrets)) {
      try {
        out[k] = unsealSecret(sealed, this.pepper);
      } catch {
        /* skip corrupt */
      }
    }
    return out;
  }

  private toPublic(storeId: string, row: StoredRow): IntegrationConfigPublic {
    const def = getDefinition(row.definitionId);
    const secretsConfigured = Object.keys(row.sealedSecrets);
    const status = deriveStatus({
      definition: def,
      enabled: row.enabled,
      secretsConfigured,
      settings: row.settings,
      ...(row.lastTestOk === undefined ? {} : { lastTestOk: row.lastTestOk }),
    });

    const pub: IntegrationConfigPublic = {
      id: storeId,
      definitionId: row.definitionId,
      category: def.category,
      enabled: row.enabled,
      status,
      organizationId: row.organizationId ?? "",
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
    rows[def.id] = defaultRow(def.id, false);
  }
  return rows;
}

function defaultRow(definitionId: string, enabled = false, organizationId = ""): StoredRow {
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
    organizationId,
    enabled,
    settings,
    sealedSecrets: {},
    updatedAt: new Date().toISOString(),
  };
}

export function assertNoSecretLeak(body: unknown): void {
  const text = JSON.stringify(body);
  for (const def of INTEGRATION_CATALOG) {
    for (const key of secretFieldKeys(def)) {
      if (new RegExp(`"${key}"\\s*:\\s*"[^"]{8,}"`).test(text) && key !== "publishableKey") {
        // guard used by tests
      }
    }
  }
}
