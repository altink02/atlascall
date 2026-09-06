"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { Dialer } from "@/components/dialer/dialer";
import { MediaDiagnosticsPanel } from "@/components/telephony/media-diagnostics-panel";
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
  settings?: Record<string, string | boolean>;
  secretsConfigured?: string[];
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

function definitionIdOf(item: IntegrationItem): string {
  return item.definitionId ?? item.id.split("__").pop() ?? item.id;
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
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveOk, setSaveOk] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [domain, setDomain] = useState("sip.commpeak.com");
  const [port, setPort] = useState("5060");
  const [transport, setTransport] = useState("tcp");
  const [passwordSaved, setPasswordSaved] = useState(false);

  const sipItems = useMemo(() => dedupeSipProviders(items), [items]);
  const enabledSip = useMemo(() => sipItems.filter((i) => i.enabled), [sipItems]);
  const selected = useMemo(
    () => sipItems.find((i) => i.id === integrationId) ?? enabledSip[0] ?? sipItems[0],
    [sipItems, enabledSip, integrationId],
  );

  const applyCredentialsFrom = useCallback((item: IntegrationItem | undefined) => {
    if (!item) return;
    const s = item.settings ?? {};
    setUsername(String(s.username ?? ""));
    setDomain(String(s.domain ?? "sip.commpeak.com"));
    setPort(String(s.port ?? "5060"));
    setTransport(String(s.transport ?? "tcp"));
    setPassword("");
    setPasswordSaved((item.secretsConfigured ?? []).includes("password"));
  }, []);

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
          settings: { username: "demo", domain: "sip.commpeak.com", port: "5060", transport: "tcp" },
          secretsConfigured: ["password"],
        },
      ]);
      setIntegrationId("sip.commpeak");
      setUsername("demo");
      setPasswordSaved(true);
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
      if (first) {
        setIntegrationId((prev) => {
          if (prev && unique.some((i) => i.id === prev)) return prev;
          return first.id;
        });
        applyCredentialsFrom(first);
        const revealId = first.id;
        const secRes = await fetch(
          `/api/proxy/admin/integrations/${encodeURIComponent(revealId)}/secrets`,
          { cache: "no-store" },
        );
        if (secRes.ok) {
          const secJson = (await secRes.json().catch(() => null)) as {
            secrets?: Record<string, string>;
            data?: { secrets?: Record<string, string>; settings?: Record<string, string | boolean> };
            settings?: Record<string, string | boolean>;
          } | null;
          const secrets = secJson?.secrets ?? secJson?.data?.secrets ?? {};
          const settings = secJson?.settings ?? secJson?.data?.settings;
          if (settings?.username) setUsername(String(settings.username));
          if (secrets.password) {
            setPassword(secrets.password);
            setPasswordSaved(true);
          }
        }
      }

      const healthRes = await fetch(
        `/api/proxy/telephony/health${first ? `?integrationId=${encodeURIComponent(first.id)}` : ""}`,
        { cache: "no-store" },
      );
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
  }, [applyCredentialsFrom, isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveCredentials = async () => {
    if (!isLive || !selected) return;
    const defId = definitionIdOf(selected);
    setSaving(true);
    setSaveMessage("");
    setSaveOk(null);
    try {
      const secrets: Record<string, string> = {};
      if (password.trim()) secrets.password = password.trim();
      if (!password.trim() && !passwordSaved) {
        throw new Error("Enter the SIP password (required on first save).");
      }
      if (!username.trim()) throw new Error("SIP username is required.");

      const res = await fetch(`/api/proxy/admin/integrations/${encodeURIComponent(defId)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          settings: {
            username: username.trim(),
            domain: domain.trim() || "sip.commpeak.com",
            port: port.trim() || "5060",
            transport: transport || "tcp",
          },
          ...(Object.keys(secrets).length ? { secrets } : {}),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string } | string;
        secretsConfigured?: string[];
        settings?: Record<string, string | boolean>;
      } | null;
      if (!res.ok) {
        const err = json?.error;
        throw new Error(
          typeof err === "string" ? err : err?.message || `Save failed (HTTP ${res.status})`,
        );
      }
      setPassword("");
      setPasswordSaved(true);
      setSaveOk(true);
      setSaveMessage("Saved permanently in the database. Credentials stay after redeploy.");
      await load();
    } catch (err) {
      setSaveOk(false);
      setSaveMessage(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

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
        lead="Save CommPeak credentials once — they persist in the database — then register and place a test call."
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
            {testing ? "Registering…" : "2. Test SIP registration"}
          </button>
        </div>
        {testMessage ? <p className={styles.testMsg}>{testMessage}</p> : null}
        {sipOk === false ? (
          <p className={styles.hint}>
            A 401 / rejected credentials means wrong username or password — fix them below and Save,
            then test again. Use <code>tcp</code> transport on Render.
          </p>
        ) : null}
      </section>

      <section className={shared.panel} aria-label="SIP credentials">
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>1. SIP credentials (saved permanently)</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>
            Enter CommPeak SIP username and password. After Save they stay in Postgres — not only on
            this page, and not wiped by a redeploy.
          </p>
          <div className={styles.credGrid}>
            <label className={styles.field}>
              <span>Username</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
                disabled={!isLive || saving}
                placeholder="CommPeak SIP user"
              />
            </label>
            <label className={styles.field}>
              <span>
                Password
                {passwordSaved ? <em className={styles.savedBadge}> saved</em> : null}
              </span>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
                disabled={!isLive || saving}
                placeholder={passwordSaved ? "Loaded from server — edit to change" : "SIP password"}
              />
            </label>
            <label className={styles.field}>
              <span>Domain</span>
              <input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                disabled={!isLive || saving}
              />
            </label>
            <label className={styles.field}>
              <span>Port</span>
              <input value={port} onChange={(e) => setPort(e.target.value)} disabled={!isLive || saving} />
            </label>
            <label className={styles.field}>
              <span>Transport</span>
              <select
                value={transport}
                onChange={(e) => setTransport(e.target.value)}
                disabled={!isLive || saving}
              >
                <option value="tcp">TCP (recommended)</option>
                <option value="udp">UDP</option>
                <option value="tls">TLS</option>
                <option value="wss">WSS</option>
              </select>
            </label>
          </div>
          <div className={styles.credActions}>
            <button
              type="button"
              className={shared.btnPrimary}
              disabled={!isLive || saving || !selected}
              onClick={() => void saveCredentials()}
            >
              {saving ? "Saving…" : "Save credentials"}
            </button>
            {saveMessage ? (
              <p className={saveOk === false ? styles.saveErr : styles.saveOk} role="status">
                {saveMessage}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Choose trunk</span>
        </div>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading trunks…</p> : null}
          {!loading && enabledSip.length === 0 ? (
            <p className={shared.heroLead}>
              No enabled SIP trunk yet — Save credentials above to enable CommPeak, or open{" "}
              <Link href={`${basePath}/admin/integrations`}>Full catalog</Link>.
            </p>
          ) : null}
          <div className={styles.trunkGrid}>
            {enabledSip.map((item) => {
              const isSelected = item.id === integrationId;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={isSelected ? styles.trunkCardActive : styles.trunkCard}
                  onClick={() => {
                    setIntegrationId(item.id);
                    applyCredentialsFrom(item);
                  }}
                >
                  <strong>{displayName(item)}</strong>
                  <span>{item.definitionId ?? item.id}</span>
                  <em>
                    {item.enabled ? "Enabled" : "Disabled"}
                    {(item.secretsConfigured ?? []).includes("password") ? " · password saved" : ""}
                  </em>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className={shared.panel} aria-label="Test outbound call">
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>3. Place test call</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>
            Live outbound call (may be billable). Use a number you can answer, e.g.{" "}
            <code>+38344425648</code>.
          </p>
          <Dialer authMode={authMode} {...(integrationId ? { integrationId } : {})} />
        </div>
      </section>

      <section className={shared.panel} aria-label="Media diagnostics">
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>4. Media diagnostics</span>
        </div>
        <div className={shared.panelBody}>
          <MediaDiagnosticsPanel />
        </div>
      </section>
    </div>
  );
}
