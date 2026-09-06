"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { ModuleInfo } from "@/components/module-info";
import styles from "./numbers.module.css";
import type { Dictionary } from "@/i18n/types";
import type { AuthMode } from "@/auth/session-config";
import {
  DEMO_NUMBERS_ASSIGNED,
  DEMO_NUMBERS_CATALOG,
  DEMO_NUMBERS_PROVIDERS,
} from "@/demo/seed";
import { CallerIdsPanel } from "./caller-ids-panel";

const API = "/api/proxy";

type DidNumber = {
  id: string;
  e164: string;
  country: string;
  kind: string;
  regionLabel?: string;
  status: string;
  organizationId?: string;
  monthlyPriceCents: number;
  provider: string;
  demoPaid?: boolean;
  label?: string;
};

type ProviderReadiness = {
  id: string;
  name: string;
  enabled: boolean;
  status: string;
  adapterImplemented: boolean;
  active: boolean;
  detail: string;
};

type Props = {
  dict: Dictionary;
  authMode: AuthMode;
  canManageCallerIds?: boolean;
  basePath: "/app" | "/demo/app";
};

export function NumbersClient({
  dict,
  authMode,
  canManageCallerIds = false,
  basePath,
}: Props) {
  const isLive = authMode === "real";
  const np = dict.numbersPage;
  const mi = dict.moduleInfo;
  const [catalog, setCatalog] = useState<DidNumber[]>([]);
  const [assigned, setAssigned] = useState<DidNumber[]>([]);
  const [providers, setProviders] = useState<ProviderReadiness[]>([]);
  const [tab, setTab] = useState<"mine" | "catalog">("mine");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageOk, setMessageOk] = useState(true);
  const [error, setError] = useState("");
  const [showPorting, setShowPorting] = useState(false);
  const [portNumber, setPortNumber] = useState("");

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    setError("");
    if (!opts?.silent) setLoading(true);
    if (!isLive) {
      setCatalog(DEMO_NUMBERS_CATALOG);
      setAssigned(DEMO_NUMBERS_ASSIGNED);
      setProviders(DEMO_NUMBERS_PROVIDERS);
      setLoading(false);
      return;
    }
    // Real app: never seed demo numbers into state.
    setCatalog([]);
    setAssigned([]);
    setProviders([]);
    try {
      const [catRes, asnRes, provRes] = await Promise.all([
        fetch(`${API}/numbers/catalog?country=FR`, { cache: "no-store" }),
        fetch(`${API}/numbers/assigned`, { cache: "no-store" }),
        fetch(`${API}/numbers/providers`, { cache: "no-store" }),
      ]);
      if (!catRes.ok || !asnRes.ok || !provRes.ok) throw new Error("API error");
      const catJson = (await catRes.json()) as { numbers: DidNumber[]; readiness?: ProviderReadiness[] };
      const asnJson = (await asnRes.json()) as { numbers: DidNumber[] };
      const provJson = (await provRes.json()) as { items: ProviderReadiness[] };
      const stripDemo = <T extends { demoPaid?: boolean; id?: string }>(list: T[]) =>
        list.filter((n) => !n.demoPaid && n.id !== "did_demo_paid_test");
      setCatalog(stripDemo(catJson.numbers));
      setAssigned(stripDemo(asnJson.numbers));
      setProviders(provJson.items.length ? provJson.items : catJson.readiness ?? []);
    } catch {
      setError(np.apiDown);
    } finally {
      setLoading(false);
    }
  }, [np.apiDown, isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  const available = useMemo(
    () => catalog.filter((n) => n.status === "available"),
    [catalog],
  );

  const filtered = useMemo(() => {
    const list = tab === "mine" ? assigned : available;
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (n) =>
        n.e164.includes(q) ||
        (n.regionLabel?.toLowerCase().includes(q) ?? false) ||
        n.kind.includes(q),
    );
  }, [tab, assigned, available, query]);

  const monthlyTotal = useMemo(
    () => assigned.reduce((s, n) => s + n.monthlyPriceCents, 0) / 100,
    [assigned],
  );

  async function purchase(id: string) {
    setBusy(true);
    setMessage("");
    if (!isLive) {
      const num = catalog.find((n) => n.id === id);
      if (num) {
        setAssigned((prev) => [...prev, { ...num, status: "assigned" }]);
        setCatalog((prev) => prev.map((n) => (n.id === id ? { ...n, status: "assigned" } : n)));
        setMessageOk(true);
        setMessage(np.purchased);
        setTab("mine");
      }
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`${API}/numbers/purchase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerNumberId: id }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(j.message ?? "Purchase failed");
      }
      setMessageOk(true);
      setMessage(np.purchased);
      await load({ silent: true });
      setTab("mine");
    } catch (e) {
      setMessageOk(false);
      setMessage(e instanceof Error ? e.message : np.purchaseFailed);
    } finally {
      setBusy(false);
    }
  }

  async function release(id: string) {
    if (!confirm(np.releaseConfirm)) return;
    setBusy(true);
    setMessage("");
    if (!isLive) {
      setAssigned((prev) => prev.filter((n) => n.id !== id));
      setCatalog((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const { organizationId: _removed, ...rest } = n;
          return { ...rest, status: "available" };
        }),
      );
      setMessageOk(true);
      setMessage(np.released);
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`${API}/numbers/${id}/release`, { method: "POST" });
      if (!res.ok) throw new Error("Release failed");
      setMessageOk(true);
      setMessage(np.released);
      await load({ silent: true });
    } catch {
      setMessageOk(false);
      setMessage(np.releaseFailed);
    } finally {
      setBusy(false);
    }
  }

  async function attachNumber() {
    const raw = portNumber.trim();
    if (!raw) {
      setMessageOk(false);
      setMessage(np.attachFailed);
      return;
    }
    setBusy(true);
    setMessage("");
    if (!isLive) {
      setAssigned((prev) => [
        ...prev,
        {
          id: `attach_${raw}`,
          e164: raw.startsWith("+") ? raw : `+${raw}`,
          country: "FR",
          kind: "geographic",
          status: "assigned",
          monthlyPriceCents: 0,
          provider: "wholesale",
        },
      ]);
      setShowPorting(false);
      setMessageOk(true);
      setMessage(np.portingSubmitted.replace("{number}", raw));
      setPortNumber("");
      setTab("mine");
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`${API}/numbers/attach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ e164: raw }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(typeof j.message === "string" ? j.message : np.attachFailed);
      }
      setShowPorting(false);
      setMessageOk(true);
      setMessage(np.portingSubmitted.replace("{number}", raw));
      setPortNumber("");
      await load({ silent: true });
      setTab("mine");
    } catch (e) {
      setMessageOk(false);
      setMessage(e instanceof Error ? e.message : np.attachFailed);
    } finally {
      setBusy(false);
    }
  }

  function testNumber(e164: string) {
    setMessageOk(true);
    setMessage(np.testOk.replace("{number}", e164));
  }

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={np.eyebrow}
        title={np.title}
        lead={np.lead}
        actions={
          <>
            <button type="button" className={shared.btnSecondary} onClick={() => setShowPorting(true)}>
              {np.porting}
            </button>
            <button type="button" className={shared.btnSecondary} onClick={() => void load()} disabled={loading}>
              {loading ? np.loading : np.refresh}
            </button>
            <button type="button" className={shared.btnPrimary} onClick={() => setTab("catalog")} disabled={busy}>
              {np.orderNew}
            </button>
            <ModuleInfo
              buttonLabel={mi.button}
              closeLabel={mi.close}
              whoLabel={mi.whoUses}
              workflowLabel={mi.workflow}
              rulesLabel={mi.rules}
              content={mi.numbers}
            />
          </>
        }
      />

      {!isLive ? <p className={shared.bannerDemo}>{dict.common.demoBanner}</p> : null}
      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}

      <div className={shared.statsRow}>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{catalog.length}</span>
          <span className={shared.statLabel}>{np.statTotal}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{available.length}</span>
          <span className={shared.statLabel}>{np.statAvailable}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{assigned.length}</span>
          <span className={shared.statLabel}>{np.statAssigned}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{monthlyTotal.toFixed(2)} €</span>
          <span className={shared.statLabel}>{np.statMonthly}</span>
        </article>
      </div>

      {error ? <p className={styles.warn}>{error}</p> : null}
      {message ? <p className={messageOk ? styles.toastOk : styles.toastErr}>{message}</p> : null}

      <section className={styles.providerPanel}>
        <div className={styles.providerHead}>
          <h2>{np.providersTitle}</h2>
          <Link href={`${basePath}/admin/integrations`} className={styles.providerLink}>
            {np.configureProviders} ↗
          </Link>
        </div>
        <div className={styles.providerGrid}>
          {providers.map((p) => (
            <div key={p.id} className={styles.providerCard}>
              <div className={styles.providerName}>{p.name}</div>
              <div className={styles.providerDetail}>{p.detail}</div>
              <span
                className={
                  p.active ? styles.chipActive : p.enabled ? styles.chipPending : styles.chipIdle
                }
              >
                {p.active ? np.statusActive : p.enabled ? np.statusPending : np.statusIdle}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          <button
            type="button"
            className={tab === "mine" ? styles.tabActive : styles.tab}
            onClick={() => setTab("mine")}
          >
            {np.tabMine} ({assigned.length})
          </button>
          <button
            type="button"
            className={tab === "catalog" ? styles.tabActive : styles.tab}
            onClick={() => setTab("catalog")}
          >
            {np.tabCatalog} ({available.length})
          </button>
        </div>
        <input
          type="search"
          className={styles.search}
          placeholder={np.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={np.searchPlaceholder}
        />
      </div>

      <div className={styles.tableWrap}>
        {loading && filtered.length === 0 ? (
          <p className={styles.empty}>{np.loading}</p>
        ) : filtered.length === 0 ? (
          <p className={styles.empty}>{tab === "mine" ? np.emptyMine : np.emptyCatalog}</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{np.colNumber}</th>
                <th>{np.colRegion}</th>
                <th>{np.colType}</th>
                <th>{np.colMonthly}</th>
                <th>{np.colStatus}</th>
                <th>{np.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((num) => (
                <tr key={num.id}>
                  <td>
                    <span className={styles.mono}>{num.e164}</span>
                    {num.demoPaid ? (
                      <span className={`${styles.badge} ${styles.badgeDemo}`} style={{ marginLeft: "0.4rem" }}>
                        demo
                      </span>
                    ) : null}
                  </td>
                  <td>{num.regionLabel ?? "—"}</td>
                  <td>{num.kind}</td>
                  <td>{(num.monthlyPriceCents / 100).toFixed(2)} €</td>
                  <td>
                    <span
                      className={`${styles.badge} ${
                        num.status === "available"
                          ? styles.badgeAvailable
                          : styles.badgeAssigned
                      }`}
                    >
                      {num.status}
                    </span>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      {num.status === "available" && (
                        <button
                          type="button"
                          className={styles.rowBtnPrimary}
                          disabled={busy}
                          onClick={() => void purchase(num.id)}
                        >
                          {np.assign}
                        </button>
                      )}
                      {num.status === "assigned" && (
                        <>
                          <button
                            type="button"
                            className={styles.rowBtn}
                            disabled={busy}
                            onClick={() => testNumber(num.e164)}
                          >
                            {np.test}
                          </button>
                          {!num.demoPaid && (
                            <button
                              type="button"
                              className={styles.rowBtnDanger}
                              disabled={busy}
                              onClick={() => void release(num.id)}
                            >
                              {np.release}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <section className={styles.sipPanel}>
        <h2>{np.sipTitle}</h2>
        <div className={styles.sipGrid}>
          <div>
            <span className={styles.sipLabel}>{np.sipServer}</span>
            <p className={styles.sipValue}>sip.chezrelaisak.online</p>
          </div>
          <div>
            <span className={styles.sipLabel}>{np.sipPort}</span>
            <p className={styles.sipValue}>5060 / TLS 5061</p>
          </div>
          <div>
            <span className={styles.sipLabel}>{np.sipTransport}</span>
            <p className={styles.sipValue}>UDP, TCP, TLS</p>
          </div>
          <div>
            <span className={styles.sipLabel}>{np.sipCodecs}</span>
            <p className={styles.sipValue}>G.711, G.729, Opus</p>
          </div>
        </div>
      </section>

      <CallerIdsPanel authMode={authMode} canManage={canManageCallerIds} />

      {showPorting ? (
        <div className={styles.portOverlay} role="dialog" aria-modal="true">
          <div className={styles.portModal}>
            <h2>{np.portingTitle}</h2>
            <p className={styles.lead}>{np.portingLead}</p>
            <label className={styles.portLabel}>
              {np.portingNumber}
              <input
                className={styles.search}
                value={portNumber}
                onChange={(e) => setPortNumber(e.target.value)}
                placeholder="+33…"
              />
            </label>
            <div className={styles.portActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setShowPorting(false)}>
                {np.portingCancel}
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={busy}
                onClick={() => void attachNumber()}
              >
                {np.portingSubmit}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
