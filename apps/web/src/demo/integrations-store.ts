import type { IntegrationConfigPublic, IntegrationDefinition } from "@atlascall/integrations";
import { INTEGRATION_CATALOG, deriveStatus } from "@atlascall/integrations";

const STORAGE_KEY = "chezrelaisak_demo_integrations_v1";

export function demoIntegrationCatalog(): IntegrationDefinition[] {
  return INTEGRATION_CATALOG.map((d) => ({ ...d, fields: d.fields.map((f) => ({ ...f })) }));
}

function defaultConfig(def: IntegrationDefinition): IntegrationConfigPublic {
  const settings: Record<string, string | boolean> = {};
  for (const field of def.fields) {
    if (field.type === "boolean") settings[field.key] = false;
    else if (field.type === "select") settings[field.key] = field.options?.[0]?.value ?? "";
    else settings[field.key] = "";
  }
  return {
    id: `demo-${def.id}`,
    definitionId: def.id,
    category: def.category,
    enabled: false,
    status: "disabled",
    organizationId: "",
    settings,
    secretsConfigured: [],
    updatedAt: new Date().toISOString(),
  };
}

/** Ensure every catalog entry exists locally so saves are stable across refresh. */
export function ensureDemoIntegrationConfigs(): IntegrationConfigPublic[] {
  if (typeof window === "undefined") return [];
  const existing = readRaw();
  const byId = new Map(existing.map((c) => [c.definitionId, c]));
  let changed = false;
  const next: IntegrationConfigPublic[] = [];
  for (const def of INTEGRATION_CATALOG) {
    const prev = byId.get(def.id);
    if (prev) {
      next.push(prev);
    } else {
      next.push(defaultConfig(def));
      changed = true;
    }
  }
  if (changed || existing.length !== next.length) {
    writeDemoIntegrationConfigs(next);
  }
  return next;
}

function readRaw(): IntegrationConfigPublic[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IntegrationConfigPublic[];
    return Array.isArray(parsed)
      ? parsed.map((c) => ({ ...c, organizationId: c.organizationId ?? "" }))
      : [];
  } catch {
    return [];
  }
}

export function readDemoIntegrationConfigs(): IntegrationConfigPublic[] {
  return ensureDemoIntegrationConfigs();
}

export function writeDemoIntegrationConfigs(items: IntegrationConfigPublic[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Quota / private mode — ignore; UI still works for the session.
  }
}

export function upsertDemoIntegration(input: {
  definitionId: string;
  enabled: boolean;
  settings: Record<string, string | boolean>;
  secrets?: Record<string, string>;
}): IntegrationConfigPublic {
  const def = INTEGRATION_CATALOG.find((d) => d.id === input.definitionId);
  if (!def) throw new Error("Unknown integration");
  const items = ensureDemoIntegrationConfigs();
  const prev = items.find((c) => c.definitionId === input.definitionId);
  const secretKeys = new Set(prev?.secretsConfigured ?? []);
  for (const key of Object.keys(input.secrets ?? {})) {
    if ((input.secrets?.[key] ?? "").trim()) secretKeys.add(key);
  }
  const secretsConfigured = [...secretKeys];
  const status = deriveStatus({
    definition: def,
    enabled: input.enabled,
    secretsConfigured,
    settings: input.settings,
  });
  const next: IntegrationConfigPublic = {
    id: prev?.id ?? `demo-${input.definitionId}`,
    definitionId: input.definitionId,
    category: def.category,
    enabled: input.enabled,
    status,
    organizationId: prev?.organizationId ?? "",
    settings: { ...input.settings },
    secretsConfigured,
    updatedAt: new Date().toISOString(),
    ...(prev?.lastTestAt ? { lastTestAt: prev.lastTestAt } : {}),
    ...(typeof prev?.lastTestOk === "boolean" ? { lastTestOk: prev.lastTestOk } : {}),
    ...(prev?.lastTestDetail ? { lastTestDetail: prev.lastTestDetail } : {}),
  };
  const rest = items.filter((c) => c.definitionId !== input.definitionId);
  writeDemoIntegrationConfigs([...rest, next]);
  return next;
}

export function testDemoIntegration(definitionId: string): {
  ok: boolean;
  detail: string;
  config: IntegrationConfigPublic | null;
} {
  const items = ensureDemoIntegrationConfigs();
  const cfg = items.find((c) => c.definitionId === definitionId);
  const def = INTEGRATION_CATALOG.find((d) => d.id === definitionId);
  if (!cfg || !def) return { ok: false, detail: "Unknown integration", config: null };
  const ok = Boolean(cfg.enabled && def.adapterImplemented);
  const detail = ok
    ? "Demo connection OK (local mock — no live credentials used)."
    : "Demo test: enable the integration and ensure the adapter is ready.";
  const status = deriveStatus({
    definition: def,
    enabled: cfg.enabled,
    secretsConfigured: cfg.secretsConfigured,
    settings: cfg.settings,
    lastTestOk: ok,
  });
  const updated: IntegrationConfigPublic = {
    ...cfg,
    lastTestAt: new Date().toISOString(),
    lastTestOk: ok,
    lastTestDetail: detail,
    status,
    updatedAt: new Date().toISOString(),
  };
  writeDemoIntegrationConfigs(items.map((c) => (c.definitionId === definitionId ? updated : c)));
  return { ok, detail, config: updated };
}
