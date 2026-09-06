"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { MediaDiagnosticsPanel } from "@/components/telephony/media-diagnostics-panel";
import type { AuthMode } from "@/auth/session-config";
import styles from "./doctor.module.css";

type Props = { authMode: AuthMode };

type SipHealth = {
  ok?: boolean;
  health?: string;
  detail?: string;
  provider?: string;
};

/**
 * Browser Doctor — honest device + trunk checks.
 * Never claims agent talk path works (media bridge not implemented).
 */
export function DoctorClient({ authMode }: Props) {
  const isLive = authMode === "real";
  const [sip, setSip] = useState<SipHealth | null>(null);
  const [sipHttp, setSipHttp] = useState<number | null>(null);
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const runApiChecks = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const telephony = isLive
        ? await fetch("/api/proxy/telephony/health", { cache: "no-store" })
        : null;

      if (telephony) {
        setSipHttp(telephony.status);
        if (telephony.ok) {
          const json = await telephony.json().catch(() => null);
          setSip((json?.data ?? json) as SipHealth);
          setApiOk(true);
        } else if (telephony.status === 401 || telephony.status === 403) {
          setSip(null);
          setApiOk(true);
        } else {
          setSip({ ok: false, health: "unhealthy", detail: `HTTP ${telephony.status}` });
          setApiOk(telephony.status < 500);
        }
      } else {
        setSip(null);
        setSipHttp(null);
        setApiOk(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Doctor checks failed");
      setApiOk(false);
    } finally {
      setRunning(false);
    }
  }, [isLive]);

  useEffect(() => {
    void runApiChecks();
  }, [runApiChecks]);

  const sipOk = sip?.ok === true || sip?.health === "healthy";
  const sipForbidden = sipHttp === 401 || sipHttp === 403;

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow="Diagnostics"
        title="Doctor"
        lead="Browser mic/speakers plus API/SIP trunk checks. Agent talk path stays MEDIA_UNAVAILABLE until the media bridge ships."
        actions={
          <button
            type="button"
            className={shared.btnSecondary}
            disabled={running}
            onClick={() => void runApiChecks()}
          >
            {running ? "Checking…" : "Re-run API / SIP"}
          </button>
        }
      />

      {!isLive ? (
        <p className={shared.bannerDemo}>
          Demo mode — SIP trunk checks need a real login. Mic tests still run in this browser.
        </p>
      ) : null}
      {error ? <p className={shared.bannerLive}>{error}</p> : null}

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <h2 className={shared.panelHeadTitle}>API &amp; SIP trunk</h2>
        </div>
        <div className={shared.panelBody}>
          <ul className={styles.checkList}>
            <li className={styles.checkRow}>
              <span
                className={styles.badge}
                data-state={apiOk === true ? "pass" : apiOk === false ? "fail" : "warn"}
              >
                {apiOk === true ? "PASS" : apiOk === false ? "FAIL" : "—"}
              </span>
              <span>
                <strong>API reachability</strong>
                <span className={styles.meta}>
                  {apiOk === true
                    ? "Proxy responded"
                    : apiOk === false
                      ? "Could not reach API via proxy"
                      : isLive
                        ? "Not checked"
                        : "Sign in to LIVE to probe API"}
                </span>
              </span>
            </li>
            <li className={styles.checkRow}>
              <span
                className={styles.badge}
                data-state={
                  !isLive || sipForbidden
                    ? "idle"
                    : sipOk
                      ? "pass"
                      : sip
                        ? "fail"
                        : "warn"
                }
              >
                {!isLive || sipForbidden ? "N/A" : sipOk ? "PASS" : sip ? "FAIL" : "—"}
              </span>
              <span>
                <strong>SIP REGISTER / trunk</strong>
                <span className={styles.meta}>
                  {!isLive
                    ? "Sign in to LIVE to probe CommPeak"
                    : sipForbidden
                      ? "Your role cannot run telephony health (needs telephony/ops permission)"
                      : sip?.detail || sip?.health || "Not checked"}
                  {sip?.provider ? ` · ${sip.provider}` : ""}
                </span>
              </span>
            </li>
            <li className={styles.checkRow}>
              <span className={styles.badge} data-state="fail">
                FAIL
              </span>
              <span>
                <strong>Agent talk path (media bridge)</strong>
                <span className={styles.meta}>
                  NOT_SUPPORTED / MEDIA_UNAVAILABLE — signaling-only until media gateway ships.
                </span>
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <h2 className={shared.panelHeadTitle}>Browser media</h2>
        </div>
        <div className={shared.panelBody}>
          <MediaDiagnosticsPanel />
        </div>
      </section>
    </div>
  );
}
