"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { Dialer } from "@/components/dialer/dialer";
import type { AuthMode } from "@/auth/session-config";
import styles from "./telephony.module.css";

type IntegrationItem = {
  id: string;
  definitionId?: string;
  category: string;
  name?: string;
  enabled: boolean;
  status?: string;
  organizationId?: string | null;
};

type Props = { authMode: AuthMode; basePath: "/app" | "/demo/app" };

/** One row per SIP definition — prefer org-assigned clones over the global catalog twin. */
function dedupeSipProviders(items: IntegrationItem[]): IntegrationItem[] {
  const sip = items.filter((i) => i.category === "sip" || i.definitionId?.startsWith("sip."));
  const byDef = new Map<string, IntegrationItem>();
  for (const item of sip) {
    const def = item.definitionId ?? item.id.split("__").pop() ?? item.id;
    const existing = byDef.get(def);
    if (!existing) {
      byDef.set(def, item);
      continue;
    }
    const itemOrg = item.id.includes("__") || Boolean(item.organizationId);
    const existingOrg = existing.id.includes("__") || Boolean(existing.organizationId);
    if (itemOrg && !existingOrg) {
      byDef.set(def, item);
    } else if (item.enabled && !existing.enabled) {
      byDef.set(def, item);
    }
  }
  return [...byDef.values()];
}

function displayName(item: IntegrationItem): string {
  const base = item.name ?? item.definitionId ?? item.id;
  if (item.id.includes("__")) return `${base} (assigned)`;
  return base;
}

export function TelephonyIntegrationsClient({ authMode, basePath }: Props) {
  const isLive = authMode === "real";
  const [items, setItems] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState("");
  const [sipHealth, setSipHealth] = useState<string>("");
  const [sipOk, setSipOk] = useState<boolean | null>(null);
  const [integrationId, setIntegrationId] = useState("");
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState("");

  const sipItems = useMemo(() => dedupeSipProviders(items), [items]);
  const enabledSip = useMemo(() => sipItems.filter((i) => i.enabled), [sipItems]);

  const load = useCallback(async () => {
    if (!isLive) {
      setItems([
        {
          id: "sip.commpeak",
          definitionId: "sip.commpeak",
          category: "sip",
          name: "CommPeak SIP",
          enabled: true,
          status: "ready",
        },
      ]);
      setIntegrationId("sip.commpeak");
      setSipOk(true);
      setSipHealth("Demo — no live REGISTER");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setSipHealth("");
    setSipOk(null);
    try {
      const res = await fetch("/api/proxy/admin/integrations", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as {
        items?: IntegrationItem[];
        data?: { items?: IntegrationItem[] };
        error?: { message?: string; code?: string } | string;
      } | null;
      if (!res.ok) {
        const err = json?.error;
        const msg =
          typeof err === "string"
            ? err
            : typeof err?.message === "string"
              ? err.message
              : `HTTP ${res.status}`;
        if (res.status === 401 || res.status === 403) {
          throw new Error(`Sign in as an admin to manage SIP (${msg}).`);
        }
        throw new Error(msg);
      }
      const list = (json?.items ?? json?.data?.items ?? []) as IntegrationItem[];
      setItems(list);
      const unique = dedupeSipProviders(list);
      const first = unique.find((i) => i.enabled) ?? unique[0];
      if (first) setIntegrationId(first.id);

      const healthRes = await fetch("/api/proxy/telephony/health", { cache: "no-store" });
      if (healthRes.ok) {
        const healthJson = (await healthRes.json()) as {
          data?: { ok?: boolean; detail?: string; health?: string };
        };
        const ok = healthJson.data?.ok === true;
        setSipOk(ok);
        setSipHealth(
          healthJson.data?.detail ||
            healthJson.data?.health ||
            (ok ? "Registered" : "Not registered"),
        );
      } else if (healthRes.status === 403) {
        setSipOk(null);
        setSipHealth("Health check needs telephony permission");
      } else if (healthRes.status >= 500) {
        setSipOk(false);
        setSipHealth("API timed out checking SIP — click Test SIP registration");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load telephony integrations.");
    } finally {
      setLoading(false);
    }
  }, [isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  const runTestConnection = async () => {
    if (!isLive || !integrationId) return;
    setTesting(true);
    setTestMessage("");
    try {
      const res = await fetch(
        `/api/proxy/telephony/integrations/${encodeURIComponent(integrationId)}/test-connection`,
        { method: "POST", headers: { "content-type": "application/json" }, body: "{}" },
      );
      const json = (await res.json().catch(() => null)) as {
        data?: { ok?: boolean; detail?: string; health?: string };
        error?: { message?: string } | string;
      } | null;
      if (!res.ok) {
        const err = json?.error;
        throw new Error(
          typeof err === "string" ? err : err?.message || `HTTP ${res.status}`,
        );
      }
      const ok = json?.data?.ok === true;
      setSipOk(ok);
      setSipHealth(json?.data?.detail || json?.data?.health || (ok ? "Registered" : "Failed"));
      setTestMessage(ok ? "SIP REGISTER succeeded." : `REGISTER failed: ${json?.data?.detail ?? "unhealthy"}`);
    } catch (err) {
      setSipOk(false);
      setTestMessage(err instanceof Error ? err.message : "Test connection failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow="Telephony"
        title="SIP & test calls"
        lead="Check the trunk, register to CommPeak, then place a test outbound call."
        actions={
          <>
            <Link href={`${basePath}/numbers`} className={shared.btnSecondary}>
              Caller IDs
            </Link>
            <Link href={`${basePath}/admin/integrations`} className={shared.btnSecondary}>
              Full catalog
            </Link>
            <button type="button" className={shared.btnPrimary} onClick={() => void load()} disabled={loading}>
              Refresh
            </button>
          </>
        }
      />

      {!isLive ? (
        <p className={shared.bannerDemo}>Demo mode — test calls require a real login.</p>
      ) : null}
      {error ? (
        <p className={shared.bannerLive} role="alert">
          {error}
        </p>
      ) : null}

      <section className={styles.statusCard} aria-live="polite">
        <div className={styles.statusTop}>
          <div>
            <p className={styles.statusLabel}>SIP trunk status</p>
            <p className={styles.statusValue}>
              {loading
                ? "Checking…"
                : sipOk === true
                  ? "Ready"
                  : sipOk === false
                    ? "Not registered"
                    : "Unknown"}
            </p>
            <p className={styles.statusDetail}>{sipHealth || "—"}</p>
          </div>
          <button
            type="button"
            className={shared.btnPrimary}
            disabled={!isLive || testing || !integrationId}
            onClick={() => void runTestConnection()}
          >
            {testing ? "Registering…" : "1. Test SIP registration"}
          </button>
        </div>
        {testMessage ? <p className={styles.testMsg}>{testMessage}</p> : null}
        {sipOk === false ? (
          <p className={styles.hint}>
            If REGISTER fails from Render: set <code>SIP_TRANSPORT=tcp</code> and verify{" "}
            <code>SIP_USERNAME</code> / <code>SIP_PASSWORD</code>. A 401 means wrong credentials.
          </p>
        ) : null}
      </section>

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Choose trunk</span>
        </div>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading trunks…</p> : null}
          {!loading && enabledSip.length === 0 ? (
            <p className={shared.heroLead}>
              No enabled SIP trunk. Open{" "}
              <Link href={`${basePath}/admin/integrations`}>Full catalog</Link> and enable CommPeak.
            </p>
          ) : null}
          <div className={styles.trunkGrid}>
            {enabledSip.map((item) => {
              const selected = item.id === integrationId;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={selected ? styles.trunkCardActive : styles.trunkCard}
                  onClick={() => setIntegrationId(item.id)}
                >
                  <strong>{displayName(item)}</strong>
                  <span>{item.definitionId ?? item.id}</span>
                  <em>{item.enabled ? "Enabled" : "Disabled"}</em>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className={shared.panel} aria-label="Test outbound call">
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>2. Place test call</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>
            Live outbound call (may be billable). Use a number you can answer, e.g.{" "}
            <code>+38344425648</code>.
          </p>
          <Dialer authMode={authMode} {...(integrationId ? { integrationId } : {})} />
        </div>
      </section>
    </div>
  );
}
