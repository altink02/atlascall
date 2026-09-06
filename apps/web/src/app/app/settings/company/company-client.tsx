"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

export function SettingsCompanyClient({ authMode }: Props) {
  const isLive = authMode === "real";
  const [orgName, setOrgName] = useState("—");
  const [retentionDays, setRetentionDays] = useState(90);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(isLive);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isLive) {
      setOrgName("Demo Call Center Paris");
      setRetentionDays(90);
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const [meRes, orgRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/proxy/organizations/me", { cache: "no-store" }),
        ]);
        if (meRes.ok) {
          const json = await meRes.json();
          const me = json.data as { orgName?: string; organizationName?: string; orgId?: string };
          setOrgName(me.orgName ?? me.organizationName ?? me.orgId ?? "Organization");
        }
        if (orgRes.ok) {
          const json = await orgRes.json();
          const org = json.data as { recordingRetentionDays?: number; canEdit?: boolean; name?: string };
          if (org.name) setOrgName(org.name);
          if (org.recordingRetentionDays) setRetentionDays(org.recordingRetentionDays);
          setCanEdit(Boolean(org.canEdit));
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [isLive]);

  async function saveRetention() {
    if (!isLive || !canEdit) return;
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/proxy/organizations/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recordingRetentionDays: retentionDays }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message ?? "Save failed");
      }
      const json = await res.json();
      setRetentionDays(json.data?.recordingRetentionDays ?? retentionDays);
      setMessage("Retention saved.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Company
          </p>
          <h1 className={shared.heroTitle}>Company</h1>
          <p className={shared.heroLead}>Organization identity and recording retention.</p>
        </div>
      </header>

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading…</p> : null}
          {!loading ? (
            <div className={styles.profileForm}>
              <label className={styles.formLabel}>Organization name</label>
              <input className={styles.formInput} value={orgName} readOnly />
              <p className={styles.muted}>Rename is managed by platform console.</p>

              <label className={styles.formLabel} style={{ marginTop: "1rem" }}>
                Recording retention (days)
              </label>
              <input
                className={styles.formInput}
                type="number"
                min={1}
                max={3650}
                value={retentionDays}
                disabled={!canEdit || !isLive}
                onChange={(e) => setRetentionDays(Number(e.target.value) || 90)}
              />
              <p className={styles.muted}>
                Worker purges recordings older than this. Default 90 days.
              </p>
              {canEdit && isLive ? (
                <button
                  type="button"
                  className={shared.btnPrimary}
                  disabled={saving}
                  onClick={() => void saveRetention()}
                  style={{ marginTop: "0.75rem" }}
                >
                  {saving ? "Saving…" : "Save retention"}
                </button>
              ) : null}
              {message ? <p className={styles.muted}>{message}</p> : null}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
