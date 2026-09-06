"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { Dialer } from "@/components/dialer/dialer";
import type { AuthMode } from "@/auth/session-config";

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
  const [integrationId, setIntegrationId] = useState("");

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
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setSipHealth("");
    try {
      const res = await fetch("/api/proxy/admin/integrations", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as {
        items?: IntegrationItem[];
        data?: { items?: IntegrationItem[] };
        error?: { message?: string } | string;
      } | null;
      if (!res.ok) {
        const err = json?.error;
        const msg =
          typeof err === "string"
            ? err
            : typeof err?.message === "string"
              ? err.message
              : `HTTP ${res.status}`;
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
        if (healthJson.data && healthJson.data.ok === false) {
          setSipHealth(
            healthJson.data.detail ||
              healthJson.data.health ||
              "SIP trunk is not registered. Outbound test calls will fail until CommPeak credentials succeed.",
          );
        }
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

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow="Telephony"
        title="SIP integrations"
        lead="One trunk per provider. Assign trunks to tenants from Platform → Providers. Place a test call below."
        actions={
          <Link href={`${basePath}/admin/integrations`} className={shared.btnSecondary}>
            Full catalog
          </Link>
        }
      />

      {!isLive ? (
        <p className={shared.bannerDemo}>Demo mode — test calls require a real login.</p>
      ) : null}
      {error ? <p className={shared.bannerLive}>{error}</p> : null}
      {sipHealth ? (
        <p className={shared.bannerLive} role="status">
          SIP health: {sipHealth}. CommPeak must REGISTER from the API host. On Render, try
          SIP_TRANSPORT=tcp (UDP is often blocked). Wrong SIP_USERNAME/PASSWORD returns 401.
        </p>
      ) : null}

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>SIP trunks</span>
          <button type="button" className={shared.btnGhost} onClick={() => void load()}>
            Refresh
          </button>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>
            Provider status and health checks are non-billable. Duplicate global + org clones are
            merged so you only see one CommPeak (or other) trunk here.
          </p>
          {loading ? <p className={shared.heroLead}>Loading…</p> : null}
          {!loading && sipItems.length === 0 ? (
            <p className={shared.heroLead}>No SIP integrations configured yet.</p>
          ) : null}
          {!loading && sipItems.length > 0 ? (
            <div className={shared.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Definition</th>
                    <th>Enabled</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sipItems.map((i) => (
                    <tr key={i.id}>
                      <td>{displayName(i)}</td>
                      <td style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.8rem" }}>
                        {i.definitionId ?? i.id}
                      </td>
                      <td>{i.enabled ? "Yes" : "No"}</td>
                      <td>{i.status ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>

      <section className={shared.panel} aria-label="Test outbound call">
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Test outbound call</span>
          <select
            value={integrationId}
            onChange={(event) => setIntegrationId(event.target.value)}
            disabled={!enabledSip.length}
          >
            {enabledSip.length === 0 ? <option value="">Default provider</option> : null}
            {enabledSip.map((item) => (
              <option key={item.id} value={item.id}>
                {displayName(item)}
              </option>
            ))}
          </select>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>
            This action places a live, potentially billable outbound call — it is not a health check.
          </p>
          <Dialer authMode={authMode} {...(integrationId ? { integrationId } : {})} />
        </div>
      </section>
    </div>
  );
}
