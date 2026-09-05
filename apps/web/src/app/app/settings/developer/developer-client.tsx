"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson } from "@/lib/live-api";

type Props = { authMode: AuthMode };

type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  status: string;
  createdAt: string;
  revokedAt: string | null;
};

type WebhookRow = {
  id: string;
  url: string;
  events: string[];
  status: string;
  description: string | null;
  createdAt: string;
};

const DEFAULT_EVENTS = ["call.ended", "wallet.credited", "wallet.debited", "low_balance"];

export function SettingsDeveloperClient({ authMode }: Props) {
  const isLive = authMode === "real";
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [hooks, setHooks] = useState<WebhookRow[]>([]);
  const [events, setEvents] = useState<string[]>(DEFAULT_EVENTS);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [newKeyName, setNewKeyName] = useState("Default");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [hookUrl, setHookUrl] = useState("");
  const [hookEvents, setHookEvents] = useState("call.ended,wallet.debited,low_balance");
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isLive) return;
    const [k, w, e] = await Promise.all([
      proxyJson<{ items: ApiKeyRow[] }>("api-keys"),
      proxyJson<{ items: WebhookRow[] }>("webhooks/endpoints"),
      proxyJson<{ events: string[] }>("webhooks/events"),
    ]);
    if (k.ok && k.data?.items) setKeys(k.data.items);
    if (w.ok && w.data?.items) setHooks(w.data.items);
    if (e.ok && e.data?.events) setEvents(e.data.events);
  }, [isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createKey() {
    setError("");
    setMessage("");
    setRevealedKey(null);
    if (!isLive) {
      setMessage("Demo mode — switch to live to create API keys.");
      return;
    }
    const res = await proxyJson<{ apiKey: string; name: string }>("api-keys", {
      method: "POST",
      body: JSON.stringify({ name: newKeyName.trim() || "API key", scopes: ["read"] }),
    });
    if (!res.ok || !res.data?.apiKey) {
      setError(res.error ?? "Failed to create API key");
      return;
    }
    setRevealedKey(res.data.apiKey);
    setMessage("API key created — copy it now; it will not be shown again.");
    await load();
  }

  async function revokeKey(id: string) {
    setError("");
    const res = await proxyJson(`api-keys/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(res.error ?? "Failed to revoke key");
      return;
    }
    setMessage("API key revoked.");
    await load();
  }

  async function createHook() {
    setError("");
    setMessage("");
    setRevealedSecret(null);
    if (!isLive) {
      setMessage("Demo mode — switch to live to create webhooks.");
      return;
    }
    const selected = hookEvents
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await proxyJson<{ signingSecret: string; id: string }>("webhooks/endpoints", {
      method: "POST",
      body: JSON.stringify({
        url: hookUrl.trim(),
        events: selected.length ? selected : ["call.ended"],
      }),
    });
    if (!res.ok || !res.data?.signingSecret) {
      setError(res.error ?? "Failed to create webhook");
      return;
    }
    setRevealedSecret(res.data.signingSecret);
    setMessage("Webhook created — copy the signing secret now.");
    setHookUrl("");
    await load();
  }

  async function testHook(id: string) {
    setError("");
    const res = await proxyJson(`webhooks/endpoints/${id}/test`, { method: "POST" });
    if (!res.ok) {
      setError(res.error ?? "Test delivery failed");
      return;
    }
    setMessage("Test webhook fired — check deliveries on your endpoint.");
  }

  async function disableHook(id: string) {
    const res = await proxyJson(`webhooks/endpoints/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(res.error ?? "Failed to disable webhook");
      return;
    }
    setMessage("Webhook disabled.");
    await load();
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Developer
          </p>
          <h1 className={shared.heroTitle}>API keys & webhooks</h1>
          <p className={shared.heroLead}>
            Create tenant API keys and subscribe to call/wallet events. Secrets are shown once at
            creation.
          </p>
        </div>
      </header>

      {!isLive ? <p className={styles.demoBanner}>Demo mode — live auth required to manage keys.</p> : null}
      {message ? <p className={shared.bannerLive}>{message}</p> : null}
      {error ? <p className={styles.errorBanner}>{error}</p> : null}
      {revealedKey ? (
        <p className={shared.bannerLive}>
          API key: <code>{revealedKey}</code>
        </p>
      ) : null}
      {revealedSecret ? (
        <p className={shared.bannerLive}>
          Signing secret: <code>{revealedSecret}</code>
        </p>
      ) : null}

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>API keys</span>
        </div>
        <div className={shared.panelBody}>
          <div className={styles.profileForm}>
            <label className={styles.formLabel}>Name</label>
            <input
              className={styles.formInput}
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
            />
            <button type="button" className={shared.btnPrimary} onClick={() => void createKey()}>
              Create API key
            </button>
          </div>
          <div className={shared.tableScroll} style={{ marginTop: "1rem" }}>
            <table className={shared.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Prefix</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {keys.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No API keys yet.</td>
                  </tr>
                ) : (
                  keys.map((k) => (
                    <tr key={k.id}>
                      <td>{k.name}</td>
                      <td>
                        <code>{k.keyPrefix}…</code>
                      </td>
                      <td>{k.status}</td>
                      <td>
                        {k.status === "active" ? (
                          <button
                            type="button"
                            className={shared.btnGhost}
                            onClick={() => void revokeKey(k.id)}
                          >
                            Revoke
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Webhooks</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead} style={{ marginBottom: "0.75rem" }}>
            Available events: {events.join(", ")}
          </p>
          <div className={styles.profileForm}>
            <label className={styles.formLabel}>Endpoint URL</label>
            <input
              className={styles.formInput}
              placeholder="https://example.com/hooks/atlascall"
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
            />
            <label className={styles.formLabel}>Events (comma-separated)</label>
            <input
              className={styles.formInput}
              value={hookEvents}
              onChange={(e) => setHookEvents(e.target.value)}
            />
            <button type="button" className={shared.btnPrimary} onClick={() => void createHook()}>
              Add webhook
            </button>
          </div>
          <div className={shared.tableScroll} style={{ marginTop: "1rem" }}>
            <table className={shared.table}>
              <thead>
                <tr>
                  <th>URL</th>
                  <th>Events</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {hooks.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No webhooks yet.</td>
                  </tr>
                ) : (
                  hooks.map((h) => (
                    <tr key={h.id}>
                      <td>{h.url}</td>
                      <td>{h.events.join(", ")}</td>
                      <td>{h.status}</td>
                      <td style={{ display: "flex", gap: "0.35rem" }}>
                        {h.status === "active" ? (
                          <>
                            <button
                              type="button"
                              className={shared.btnGhost}
                              onClick={() => void testHook(h.id)}
                            >
                              Test
                            </button>
                            <button
                              type="button"
                              className={shared.btnGhost}
                              onClick={() => void disableHook(h.id)}
                            >
                              Disable
                            </button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
