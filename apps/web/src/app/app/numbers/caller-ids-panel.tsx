"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import type { AuthMode } from "@/auth/session-config";

type CallerIdRow = {
  id: string;
  e164: string;
  label: string | null;
  enabled: boolean;
  isDefault: boolean;
  usedByCount?: number;
  usedByPreview?: string[];
};

type Props = { authMode: AuthMode; canManage: boolean };

export function CallerIdsPanel({ authMode, canManage }: Props) {
  const isLive = authMode === "real";
  const [items, setItems] = useState<CallerIdRow[]>([]);
  const [e164, setE164] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!isLive) {
      setItems([
        {
          id: "cli_demo",
          e164: "+33184990001",
          label: "Demo HQ",
          enabled: true,
          isDefault: true,
          usedByCount: 1,
          usedByPreview: ["Demo Agent"],
        },
      ]);
      return;
    }
    const res = await fetch("/api/proxy/caller-ids", { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load caller IDs");
      return;
    }
    const json = await res.json();
    setItems(json.data?.items ?? []);
  }, [isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage || !e164.trim()) return;
    setBusy(true);
    setError("");
    setMessage("");
    if (!isLive) {
      setItems((prev) => [
        {
          id: `cli_${Date.now()}`,
          e164: e164.trim(),
          label: label.trim() || null,
          enabled: true,
          isDefault: prev.length === 0,
        },
        ...prev,
      ]);
      setE164("");
      setLabel("");
      setBusy(false);
      setMessage("Caller ID added (demo).");
      return;
    }
    try {
      const res = await fetch("/api/proxy/caller-ids", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          e164: e164.trim(),
          label: label.trim() || undefined,
          enabled: true,
          isDefault: items.length === 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Create failed");
      setE164("");
      setLabel("");
      setMessage("Caller ID added.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function setDefault(id: string) {
    if (!canManage || !isLive) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/proxy/caller-ids/${id}/default`, { method: "POST" });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      setError(json?.error?.message ?? "Could not set default");
      return;
    }
    setMessage("Default caller ID updated.");
    await load();
  }

  async function toggleEnabled(row: CallerIdRow) {
    if (!canManage || !isLive) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/proxy/caller-ids/${row.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: !row.enabled }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      setError(json?.error?.message ?? "Update failed");
      return;
    }
    await load();
  }

  async function remove(id: string) {
    if (!canManage) return;
    if (!window.confirm("Remove this caller ID?")) return;
    setBusy(true);
    setError("");
    if (!isLive) {
      setItems((prev) => prev.filter((x) => x.id !== id));
      setBusy(false);
      return;
    }
    const res = await fetch(`/api/proxy/caller-ids/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      setError(json?.error?.message ?? "Delete failed");
      return;
    }
    setMessage("Caller ID removed.");
    await load();
  }

  return (
    <section className={shared.panel} style={{ marginTop: "1rem" }}>
      <div className={shared.panelHead}>
        <span className={shared.panelHeadTitle}>Caller IDs (CLI)</span>
        <button type="button" className={shared.btnGhost} onClick={() => void load()}>
          Refresh
        </button>
      </div>
      <div className={shared.panelBody}>
        <p className={shared.heroLead}>
          Authorized outbound presentation numbers. Dialer and campaigns can only use enabled CLIs
          for this organization.
        </p>
        {error ? <p className={shared.bannerLive}>{error}</p> : null}
        {message ? <p className={shared.bannerLive}>{message}</p> : null}

        {canManage ? (
          <form
            onSubmit={(ev) => void create(ev)}
            style={{ display: "grid", gap: "0.5rem", maxWidth: "28rem", margin: "0.75rem 0" }}
          >
            <input
              className={shared.input}
              placeholder="+331…"
              value={e164}
              onChange={(e) => setE164(e.target.value)}
              required
            />
            <input
              className={shared.input}
              placeholder="Label (optional)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <button type="submit" className={shared.btnPrimary} disabled={busy || !e164.trim()}>
              {busy ? "Saving…" : "Add caller ID"}
            </button>
          </form>
        ) : null}

        <div className={shared.tableScroll}>
          <table className={shared.table}>
            <thead>
              <tr>
                <th>Number</th>
                <th>Label</th>
                <th>Status</th>
                <th>Default</th>
                <th>Used by</th>
                {canManage ? <th>Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 6 : 5}>No caller IDs yet.</td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <code>{row.e164}</code>
                    </td>
                    <td>{row.label || "—"}</td>
                    <td>{row.enabled ? "enabled" : "disabled"}</td>
                    <td>{row.isDefault ? "yes" : "—"}</td>
                    <td>
                      {(row.usedByCount ?? 0) > 0
                        ? `${(row.usedByPreview ?? []).join(", ")}${
                            (row.usedByCount ?? 0) > (row.usedByPreview?.length ?? 0)
                              ? ` +${(row.usedByCount ?? 0) - (row.usedByPreview?.length ?? 0)}`
                              : ""
                          }`
                        : "—"}
                    </td>
                    {canManage ? (
                      <td style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                        {isLive && !row.isDefault ? (
                          <button
                            type="button"
                            className={shared.btnGhost}
                            disabled={busy}
                            onClick={() => void setDefault(row.id)}
                          >
                            Set default
                          </button>
                        ) : null}
                        {isLive ? (
                          <button
                            type="button"
                            className={shared.btnGhost}
                            disabled={busy}
                            onClick={() => void toggleEnabled(row)}
                          >
                            {row.enabled ? "Disable" : "Enable"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={shared.btnDanger}
                          disabled={busy}
                          onClick={() => void remove(row.id)}
                        >
                          Remove
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
