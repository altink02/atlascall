import type { IntegrationConfigPublic, IntegrationDefinition } from "@atlascall/integrations";
import { INTEGRATION_CATALOG } from "@atlascall/integrations";

const STORAGE_KEY = "chezrelaisak_demo_integrations_v1";

export function demoIntegrationCatalog(): IntegrationDefinition[] {
  return INTEGRATION_CATALOG.map((d) => ({ ...d, fields: d.fields.map((f) => ({ ...f })) }));
}

export function readDemoIntegrationConfigs(): IntegrationConfigPublic[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IntegrationConfigPublic[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeDemoIntegrationConfigs(items: IntegrationConfigPublic[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function upsertDemoIntegration(input: {
  definitionId: string;
  enabled: boolean;
  settings: Record<string, string | boolean>;
  secrets?: Record<string, string>;
}): IntegrationConfigPublic {
  const def = INTEGRATION_CATALOG.find((d) => d.id === input.definitionId);
  if (!def) throw new Error("Unknown integration");
  const items = readDemoIntegrationConfigs();
  const prev = items.find((c) => c.definitionId === input.definitionId);
  const secretKeys = new Set(prev?.secretsConfigured ?? []);
  for (const key of Object.keys(input.secrets ?? {})) {
    if ((input.secrets?.[key] ?? "").trim()) secretKeys.add(key);
  }
  const next: IntegrationConfigPublic = {
    id: prev?.id ?? `demo-${input.definitionId}`,
    definitionId: input.definitionId,
    category: def.category,
    enabled: input.enabled,
    status: input.enabled ? (def.adapterImplemented ? "configured" : "not_configured") : "disabled",
    settings: { ...input.settings },
    secretsConfigured: [...secretKeys],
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
  const items = readDemoIntegrationConfigs();
  const cfg = items.find((c) => c.definitionId === definitionId);
  const def = INTEGRATION_CATALOG.find((d) => d.id === definitionId);
  const ok = Boolean(cfg?.enabled && def?.adapterImplemented);
  const detail = ok
    ? "Demo connection OK (local mock — no live credentials used)."
    : "Demo test: enable the integration and ensure the adapter is ready.";
  if (!cfg) return { ok: false, detail, config: null };
  const updated: IntegrationConfigPublic = {
    ...cfg,
    lastTestAt: new Date().toISOString(),
    lastTestOk: ok,
    lastTestDetail: detail,
    status: ok ? "ready_mock" : cfg.status,
    updatedAt: new Date().toISOString(),
  };
  writeDemoIntegrationConfigs(items.map((c) => (c.definitionId === definitionId ? updated : c)));
  return { ok, detail, config: updated };
}
