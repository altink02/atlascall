"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { SafeExternalLink } from "@/components/safe-external-link";
import { INTEGRATION_DOCS_URLS } from "@/lib/integration-docs";
import styles from "./integrations.module.css";
import type { Dictionary } from "@/i18n/types";
import type { AuthMode } from "@/auth/session-config";
import {
  demoIntegrationCatalog,
  readDemoIntegrationConfigs,
  testDemoIntegration,
  upsertDemoIntegration,
} from "@/demo/integrations-store";
import Link from "next/link";

type Field = {
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder?: string;
  help?: string;
  secret?: boolean;
  options?: { value: string; label: string }[];
};

type Definition = {
  id: string;
  category: string;
  name: string;
  description: string;
  docsUrl?: string;
  adapterImplemented: boolean;
  fields: Field[];
};

type Config = {
  id: string;
  definitionId: string;
  category: string;
  enabled: boolean;
  status: string;
  settings: Record<string, string | boolean>;
  secretsConfigured: string[];
  lastTestAt?: string;
  lastTestOk?: boolean;
  lastTestDetail?: string;
};

/** Same-origin proxy with server-side RBAC check. */
const API = "/api/proxy";

const CATEGORY_ICONS: Record<string, string> = {
  numbers: "☎",
  sip: "📡",
  billing: "💳",
  crm: "🔗",
  email: "✉",
};

type Props = { dict: Dictionary; authMode?: AuthMode };

function defaultSettings(def: Definition): Record<string, string | boolean> {
  const settings: Record<string, string | boolean> = {};
  for (const field of def.fields) {
    if (field.type === "boolean") settings[field.key] = false;
    else if (field.type === "select") settings[field.key] = field.options?.[0]?.value ?? "";
    else settings[field.key] = "";
  }
  return settings;
}

export function IntegrationsClient({ dict, authMode = "demo" }: Props) {
  const isLive = authMode === "real";
  const [catalog, setCatalog] = useState<Definition[]>([]);
  const [configs, setConfigs] = useState<Config[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [formSettings, setFormSettings] = useState<Record<string, string | boolean>>({});
  const [formSecrets, setFormSecrets] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"ok" | "err" | "info">("info");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const categories = useMemo(
    () =>
      [
        { id: "numbers", label: dict.integrations.catNumbers },
        { id: "sip", label: dict.integrations.catSip },
        { id: "billing", label: dict.integrations.catBilling },
        { id: "crm", label: dict.integrations.catCrm },
        { id: "email", label: dict.integrations.catEmail },
      ] as const,
    [dict],
  );

  const statusLabel = useCallback(
    (status: string | undefined) => {
      if (!status) return dict.common.dash;
      const map = dict.status as Record<string, string>;
      return map[status] ?? status;
    },
    [dict],
  );

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    setError("");
    if (!opts?.silent) setLoading(true);
    try {
      if (!isLive) {
        const nextCatalog = demoIntegrationCatalog() as Definition[];
        const nextConfigs = readDemoIntegrationConfigs() as Config[];
        setCatalog(nextCatalog);
        setConfigs(nextConfigs);
        setSelectedId((prev) => {
          if (prev && nextCatalog.some((d) => d.id === prev)) return prev;
          const preferred =
            nextConfigs.find((c) => c.enabled && c.definitionId !== "numbers.mock")?.definitionId ??
            nextConfigs.find((c) => c.enabled)?.definitionId ??
            nextCatalog.find((d) => d.id !== "numbers.mock")?.id ??
            (nextCatalog[0]?.id || "");
          return preferred;
        });
        return;
      }
      const [cRes, iRes] = await Promise.all([
        fetch(`${API}/admin/integrations/catalog`, { cache: "no-store" }),
        fetch(`${API}/admin/integrations`, { cache: "no-store" }),
      ]);
      if (!cRes.ok || !iRes.ok) throw new Error("API down");
      const cJson = (await cRes.json()) as {
        integrations?: Definition[];
        data?: { integrations?: Definition[] } | Definition[];
      };
      const iJson = (await iRes.json()) as {
        items?: Config[];
        data?: { items?: Config[] } | Config[];
      };
      const nextCatalog =
        cJson.integrations ??
        (Array.isArray(cJson.data) ? cJson.data : cJson.data?.integrations);
      const nextConfigs =
        iJson.items ??
        (Array.isArray(iJson.data) ? iJson.data : iJson.data?.items);
      // Never wipe a working UI with [] if the payload shape is unexpected.
      if (!Array.isArray(nextCatalog) || !Array.isArray(nextConfigs)) {
        throw new Error("API down");
      }
      setCatalog(nextCatalog);
      setConfigs(nextConfigs);
      setSelectedId((prev) => {
        if (prev && nextCatalog.some((d) => d.id === prev)) return prev;
        const preferred =
          nextConfigs.find((c) => c.enabled && c.definitionId !== "numbers.mock")?.definitionId ??
          nextConfigs.find((c) => c.enabled)?.definitionId ??
          nextCatalog.find((d) => d.id !== "numbers.mock")?.id ??
          (nextCatalog[0]?.id || "");
        return preferred;
      });
    } catch (err) {
      const host = "atlascall-api.onrender.com";
      const detail = err instanceof Error ? err.message : "API down";
      if (/403|401|Forbidden|Insufficient|Sign in/i.test(detail)) {
        setError(detail);
      } else if (/timeout|EMPTY|502|503|Failed to fetch|Network/i.test(detail)) {
        setError(
          dict.integrations.apiDown.replace("{url}", host) +
            ` (${detail}). The API may be waking up — wait 30s and Refresh.`,
        );
      } else {
        setError(
          dict.integrations.apiDown.replace("{url}", host) +
            (detail && detail !== "API down" ? ` (${detail})` : ""),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [dict.integrations.apiDown, isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedDef = useMemo(
    () => catalog.find((d) => d.id === selectedId),
    [catalog, selectedId],
  );
  /** Prefer platform-global row, then org clone — never pick a random first match. */
  const selectedCfg = useMemo(() => {
    const exact = configs.find((c) => c.id === selectedId);
    if (exact) return exact;
    const sameDef = configs.filter((c) => c.definitionId === selectedId);
    if (sameDef.length === 0) return undefined;
    return (
      sameDef.find((c) => c.id === selectedId || !c.id.includes("__")) ??
      sameDef.find((c) => c.enabled) ??
      sameDef[0]
    );
  }, [configs, selectedId]);

  useEffect(() => {
    if (!selectedDef) return;
    if (selectedCfg) {
      setEnabled(selectedCfg.enabled);
      setFormSettings({ ...defaultSettings(selectedDef), ...selectedCfg.settings });
    } else {
      setEnabled(false);
      setFormSettings(defaultSettings(selectedDef));
    }
    setFormSecrets({});
    setMessage("");

    if (!isLive || !selectedCfg) return;
    const storeId = selectedCfg.id;
    let cancelled = false;
    void (async () => {
      const res = await fetch(`${API}/admin/integrations/${encodeURIComponent(storeId)}/secrets`, {
        cache: "no-store",
      });
      if (!res.ok || cancelled) return;
      const json = (await res.json().catch(() => null)) as {
        secrets?: Record<string, string>;
        data?: { secrets?: Record<string, string> };
      } | null;
      const secrets = json?.secrets ?? json?.data?.secrets ?? {};
      if (!cancelled && Object.keys(secrets).length) {
        setFormSecrets(secrets);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedDef, selectedCfg, isLive]);

  const selectProvider = useCallback((id: string) => {
    setSelectedId(id);
    // On stacked (mobile) layout, bring the detail panel into view.
    window.requestAnimationFrame(() => {
      document.getElementById("integration-detail")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q),
    );
  }, [catalog, query]);

  const stats = useMemo(() => {
    const enabledCount = configs.filter((c) => c.enabled).length;
    const liveCount = configs.filter(
      (c) =>
        c.status === "connected" ||
        c.status === "configured" ||
        c.status === "ready_mock",
    ).length;
    const pendingCount = catalog.filter((d) => !d.adapterImplemented).length;
    return { enabledCount, liveCount, pendingCount, total: catalog.length };
  }, [catalog, configs]);

  async function save() {
    if (!selectedDef) return;
    setBusy(true);
    setMessage("");
    try {
      const secrets: Record<string, string> = {};
      for (const [k, v] of Object.entries(formSecrets)) {
        if (v.trim()) secrets[k] = v.trim();
      }
      if (!isLive) {
        upsertDemoIntegration({
          definitionId: selectedDef.id,
          enabled,
          settings: formSettings,
          ...(Object.keys(secrets).length ? { secrets } : {}),
        });
        setMessageKind("ok");
        setMessage(dict.integrations.saved);
        setFormSecrets({});
        await load({ silent: true });
        return;
      }
      const res = await fetch(`${API}/admin/integrations/${selectedDef.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          settings: formSettings,
          ...(Object.keys(secrets).length ? { secrets } : {}),
        }),
      });
      if (!res.ok) {
        const failJson = (await res.json().catch(() => null)) as {
          error?: { message?: string } | string;
          message?: string;
        } | null;
        const detail =
          (typeof failJson?.error === "string"
            ? failJson.error
            : failJson?.error?.message) ||
          failJson?.message ||
          `HTTP ${res.status}`;
        throw new Error(detail);
      }
      setMessageKind("ok");
      setMessage(`${dict.integrations.saved} Credentials persist in the database across redeploys.`);
      setFormSecrets({});
      await load({ silent: true });
    } catch (err) {
      setMessageKind("err");
      setMessage(err instanceof Error ? err.message : dict.integrations.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  async function runTest() {
    if (!selectedDef) return;
    setBusy(true);
    setMessage("");
    try {
      if (!isLive) {
        const result = testDemoIntegration(selectedDef.id);
        setMessageKind(result.ok ? "ok" : "err");
        setMessage(result.detail);
        await load({ silent: true });
        return;
      }
      const res = await fetch(`${API}/admin/integrations/${selectedDef.id}/test`, {
        method: "POST",
      });
      const json = (await res.json()) as { ok: boolean; detail: string };
      setMessageKind(json.ok ? "ok" : "err");
      setMessage(json.detail);
      await load({ silent: true });
    } catch {
      setMessageKind("err");
      setMessage(dict.integrations.testFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.groupPlatform}
        title={dict.integrations.title}
        lead={dict.integrations.lead}
        actions={
          <button
            type="button"
            className={shared.btnSecondary}
            onClick={() => void load()}
            disabled={loading || busy}
          >
            {loading ? dict.common.loading : dict.common.refresh}
          </button>
        }
      />

      <div className={shared.statsRow}>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{stats.total}</span>
          <span className={shared.statLabel}>{dict.integrations.statProviders}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{stats.enabledCount}</span>
          <span className={shared.statLabel}>{dict.common.enabled}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{stats.liveCount}</span>
          <span className={shared.statLabel}>{dict.integrations.statConfigured}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{stats.pendingCount}</span>
          <span className={shared.statLabel}>{dict.integrations.statPending}</span>
        </article>
      </div>

      {error ? <p className={styles.warn}>{error}</p> : null}

      <p className={shared.bannerLive}>
        SIP trunk test calls moved to{" "}
        <Link href="/app/integrations/telephony">Telephony integrations</Link>.
      </p>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.searchWrap}>
            <input
              type="search"
              className={styles.search}
              placeholder="Search providers…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search integrations"
            />
          </div>
          {loading && catalog.length === 0 ? (
            <p className={styles.loadingHint}>Loading catalog…</p>
          ) : (
            categories.map((cat) => {
              const items = filteredCatalog.filter((d) => d.category === cat.id);
              if (items.length === 0) return null;
              return (
                <section key={cat.id} className={styles.catSection}>
                  <h2 className={styles.cat}>
                    <span>{CATEGORY_ICONS[cat.id] ?? "•"}</span>
                    {cat.label}
                  </h2>
                  <ul>
                    {items.map((d) => {
                      const cfg = configs.find((c) => c.definitionId === d.id);
                      const active = selectedId === d.id;
                      return (
                        <li key={d.id}>
                          <button
                            type="button"
                            className={active ? styles.activeItem : styles.item}
                            onClick={() => selectProvider(d.id)}
                            aria-current={active ? "true" : undefined}
                          >
                            <span className={styles.itemName}>{d.name}</span>
                            <span className={`${styles.statusDot} ${styles[`status_${cfg?.status ?? "not_configured"}`]}`} />
                            <span className={styles.badge}>{statusLabel(cfg?.status)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })
          )}
        </aside>

        <section className={styles.detail} id="integration-detail" aria-live="polite">
          {selectedDef ? (
            <>
              <header className={styles.detailHead}>
                <div className={styles.detailHeadContent}>
                  <div className={styles.providerTitleRow}>
                    <span className={styles.providerIcon}>{CATEGORY_ICONS[selectedDef.category] ?? "⚙"}</span>
                    <h2>{selectedDef.name}</h2>
                  </div>
                  <p>{selectedDef.description}</p>
                  <div className={styles.metaRow}>
                    {selectedDef.adapterImplemented ? (
                      <span className={styles.chipOk}>Adapter ready</span>
                    ) : (
                      <span className={styles.chipWarn}>{dict.integrations.adapterPending}</span>
                    )}
                    {selectedCfg?.lastTestAt ? (
                      <span className={selectedCfg.lastTestOk ? styles.chipOk : styles.chipErr}>
                        Last test: {selectedCfg.lastTestOk ? "OK" : "Failed"}
                      </span>
                    ) : null}
                  </div>
                  {(() => {
                    const docsHref = INTEGRATION_DOCS_URLS[selectedDef.id];
                    return docsHref ? (
                      <SafeExternalLink href={docsHref} className={styles.docsLink}>
                        {dict.integrations.docsLink} ↗
                      </SafeExternalLink>
                    ) : null;
                  })()}
                </div>
                <label className={styles.toggle}>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                  />
                  <span>{dict.common.enabled}</span>
                </label>
              </header>

              <div className={styles.fields}>
                {selectedDef.fields.map((field) => (
                  <label key={field.key} className={styles.field}>
                    <span className={styles.fieldLabel}>
                      {field.label}
                      {field.required ? " *" : ""}
                      {field.secret && selectedCfg?.secretsConfigured.includes(field.key) ? (
                        <em className={styles.secretOk}>{dict.integrations.alreadyStored}</em>
                      ) : null}
                    </span>
                    {field.type === "select" ? (
                      <select
                        value={String(formSettings[field.key] ?? "")}
                        onChange={(e) =>
                          setFormSettings((s) => ({ ...s, [field.key]: e.target.value }))
                        }
                      >
                        {(field.options ?? []).map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    ) : field.type === "boolean" ? (
                      <label className={styles.checkRow}>
                        <input
                          type="checkbox"
                          checked={Boolean(formSettings[field.key])}
                          onChange={(e) =>
                            setFormSettings((s) => ({ ...s, [field.key]: e.target.checked }))
                          }
                        />
                        <span>{field.help ?? "Enabled"}</span>
                      </label>
                    ) : (
                      <input
                        type={
                          field.secret && formSecrets[field.key]
                            ? "text"
                            : field.type === "password"
                              ? "password"
                              : "text"
                        }
                        placeholder={
                          field.secret && selectedCfg?.secretsConfigured.includes(field.key)
                            ? "••••••••"
                            : field.placeholder
                        }
                        value={
                          field.secret
                            ? (formSecrets[field.key] ?? "")
                            : String(formSettings[field.key] ?? "")
                        }
                        onChange={(e) => {
                          if (field.secret) {
                            setFormSecrets((s) => ({ ...s, [field.key]: e.target.value }));
                          } else {
                            setFormSettings((s) => ({ ...s, [field.key]: e.target.value }));
                          }
                        }}
                        autoComplete="off"
                      />
                    )}
                    {field.help && field.type !== "boolean" ? <small>{field.help}</small> : null}
                  </label>
                ))}
                {selectedDef.fields.length === 0 ? (
                  <p className={styles.info}>{dict.integrations.noKeysRequired}</p>
                ) : null}
              </div>

              <footer className={styles.detailActions}>
                <button
                  type="button"
                  className={shared.btnPrimary}
                  disabled={busy}
                  onClick={() => void save()}
                >
                  {busy ? dict.common.saving : dict.common.save}
                </button>
                <button
                  type="button"
                  className={shared.btnSecondary}
                  disabled={busy}
                  onClick={() => void runTest()}
                >
                  {busy ? dict.common.testing : dict.common.test}
                </button>
              </footer>
              <p className={styles.fine}>
                “Test” validates stored configuration only. It is a non-billable check and does not
                place a live call. Use Telephony integrations for an explicit outbound test call.
              </p>

              {message ? (
                <p className={messageKind === "ok" ? styles.toastOk : messageKind === "err" ? styles.toastErr : styles.toastInfo}>
                  {message}
                </p>
              ) : null}
              {selectedCfg?.lastTestDetail ? (
                <p className={styles.fine}>
                  {dict.integrations.lastTest.replace("{detail}", selectedCfg.lastTestDetail)}
                </p>
              ) : null}
            </>
          ) : (
            <div className={styles.emptyDetail}>
              <p>{dict.integrations.selectProvider}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
