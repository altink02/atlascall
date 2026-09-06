"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { RoleCode } from "@atlascall/rbac";
import type { AuthMode } from "@/auth/session-config";
import styles from "./ops-status-banners.module.css";

type Props = {
  mode: AuthMode;
  role: RoleCode;
};

/**
 * LIVE-only ops banners: emergency stop + SIP trunk down.
 * Never fakes green — missing/unauthorized checks stay silent or warn honestly.
 */
export function OpsStatusBanners({ mode, role }: Props) {
  const [emergency, setEmergency] = useState<{ active: boolean; reason?: string | null } | null>(
    null,
  );
  const [sip, setSip] = useState<{ ok: boolean; detail: string } | null>(null);

  const refresh = useCallback(async () => {
    if (mode !== "real") return;

    let orgQuery = "";
    if (role === "PLATFORM_SUPER_ADMIN") {
      const orgsRes = await fetch("/api/proxy/platform/organizations", { cache: "no-store" });
      if (orgsRes.ok) {
        const oj = await orgsRes.json().catch(() => null);
        const list = Array.isArray(oj?.data) ? oj.data : [];
        const demo =
          list.find((o: { slug?: string }) => o.slug === "demo-atlascall") ?? list[0];
        if (demo?.id) orgQuery = `?organizationId=${encodeURIComponent(demo.id)}`;
      }
    }

    const [emRes, sipRes] = await Promise.all([
      fetch(`/api/proxy/campaigns/emergency-status${orgQuery}`, { cache: "no-store" }),
      fetch("/api/proxy/telephony/health", { cache: "no-store" }),
    ]);

    if (emRes.ok) {
      const ej = await emRes.json().catch(() => null);
      const data = ej?.data ?? ej;
      setEmergency({
        active: Boolean(data?.active),
        reason: data?.reason ?? null,
      });
    }

    if (sipRes.ok) {
      const sj = await sipRes.json().catch(() => null);
      const data = sj?.data ?? sj;
      const ok = data?.ok === true || data?.health === "healthy";
      setSip({
        ok,
        detail: String(data?.detail ?? data?.health ?? (ok ? "Trunk OK" : "Trunk unhealthy")),
      });
    } else if (sipRes.status === 401 || sipRes.status === 403) {
      setSip(null);
    } else {
      setSip({ ok: false, detail: `Telephony health HTTP ${sipRes.status}` });
    }
  }, [mode, role]);

  useEffect(() => {
    void refresh();
    if (mode !== "real") return;
    const t = window.setInterval(() => void refresh(), 45_000);
    return () => window.clearInterval(t);
  }, [mode, refresh]);

  if (mode !== "real") return null;

  return (
    <div className={styles.stack} aria-live="polite">
      {emergency?.active ? (
        <div className={styles.bannerDanger} role="alert" data-testid="ops-banner-emergency">
          <strong>Emergency stop active</strong>
          <span>
            {emergency.reason?.trim()
              ? emergency.reason
              : "New outbound dialing is frozen. Active calls are not force-hung."}
          </span>
          <Link href="/app/campaigns" className={styles.link}>
            Campaigns
          </Link>
        </div>
      ) : null}
      {sip && !sip.ok ? (
        <div className={styles.bannerWarn} role="status" data-testid="ops-banner-sip">
          <strong>SIP trunk not healthy</strong>
          <span>{sip.detail}</span>
          <Link href="/app/doctor" className={styles.link}>
            Doctor
          </Link>
        </div>
      ) : null}
    </div>
  );
}
