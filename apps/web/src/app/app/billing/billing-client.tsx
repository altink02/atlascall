"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PLANS } from "@atlascall/billing";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { ModuleInfo } from "@/components/module-info";
import { useToast } from "@/components/app-toast";
import type { AuthMode } from "@/auth/session-config";
import type { Dictionary } from "@/i18n/types";
import { t } from "@/i18n/format";
import { proxyJson } from "@/lib/live-api";
import { DEMO_BILLING_STATUS } from "@/demo/seed";

type Quota = {
  resource: string;
  limit: number;
  used: number;
  remaining: number | null;
  unlimited: boolean;
  source: string;
  softWarn: boolean;
};

type BillingStatus = {
  plan: string | null;
  status?: string | null;
  billingMode?: string;
  organizationName?: string | null;
  organizationId?: string | null;
  minutesUsed?: number;
  minutesIncluded?: number;
  stripeConfigured?: boolean;
  telephonyConfigured?: boolean;
  telephonyProvider?: string;
  walletTopupAmountsCents?: number[];
  wallet?: {
    balanceCents: number;
    availableCents: number;
    reservedCents: number;
    currency: string;
    lowBalance: boolean;
  } | null;
  quotas?: Quota[];
  packages?: Array<{
    id: string;
    label: string;
    remainingMinutes: number;
    originalMinutes: number;
    destinationScope: string;
  }>;
  roleCounts?: Record<string, number>;
};

type Txn = {
  id: string;
  type: string;
  amountCents: number;
  balanceAfterCents: number;
  description: string | null;
  createdAt: string;
};

type Props = { dict: Dictionary; authMode: AuthMode };

export function BillingClient({ dict, authMode }: Props) {
  const bp = dict.billingPage;
  const mi = dict.moduleInfo;
  const { notify } = useToast();
  const isLive = authMode === "real";
  const [status, setStatus] = useState<BillingStatus | null>(isLive ? null : (DEMO_BILLING_STATUS as BillingStatus));
  const [txns, setTxns] = useState<Txn[]>([]);
  const [walletOrgId, setWalletOrgId] = useState<string | null>(null);
  const [voucherCode, setVoucherCode] = useState("");
  const [topupRequests, setTopupRequests] = useState<
    Array<{ id: string; amountCents: number | null; status: string; createdAt: string }>
  >([]);
  const [invoices, setInvoices] = useState<
    Array<{
      id: string;
      number: string;
      status: string;
      totalCents: number;
      usageCents: number;
      periodStart: string;
      periodEnd: string;
      createdAt: string;
    }>
  >([]);

  useEffect(() => {
    if (!isLive) {
      setStatus(DEMO_BILLING_STATUS as BillingStatus);
      return;
    }
    void (async () => {
      const res = await proxyJson<BillingStatus>("billing/status");
      if (res.ok) {
        setStatus(res.data);
        const orgId = res.data?.organizationId ?? null;
        if (orgId) {
          setWalletOrgId(orgId);
          const tRes = await fetch(`/api/proxy/wallet/${orgId}/transactions?limit=20`, { cache: "no-store" });
          if (tRes.ok) {
            const json = await tRes.json();
            setTxns(json.data ?? []);
          }
        }
      } else {
        notify(res.error ?? "Failed to load billing status", "error");
      }

      const invRes = await fetch("/api/proxy/invoices?limit=20", { cache: "no-store" });
      if (invRes.ok) {
        const invJson = await invRes.json();
        setInvoices(invJson.data?.items ?? []);
      }

      const reqRes = await fetch("/api/proxy/billing/topup-requests", { cache: "no-store" });
      if (reqRes.ok) {
        const reqJson = await reqRes.json();
        setTopupRequests(reqJson.data ?? []);
      }
    })();
  }, [isLive, notify]);

  async function checkout(planCode: string) {
    if (!isLive) {
      notify(dict.common.demoBanner, "info");
      return;
    }
    const res = await proxyJson<{ url?: string }>("billing/checkout", {
      method: "POST",
      body: JSON.stringify({ planCode }),
    });
    if (res.ok && res.data?.url) {
      window.location.href = res.data.url;
      return;
    }
    notify(res.error ?? bp.stripeNote, "info");
  }

  async function walletTopup(amountCents: number) {
    if (!isLive) {
      notify(dict.common.demoBanner, "info");
      return;
    }
    const res = await proxyJson<{ url?: string }>("billing/wallet-topup", {
      method: "POST",
      body: JSON.stringify({ amountCents }),
    });
    if (res.ok && res.data?.url) {
      window.location.href = res.data.url;
      return;
    }
    notify(
      res.error ??
        (status?.stripeConfigured
          ? "Could not start Stripe top-up"
          : "Stripe is not configured — wallet top-up requires STRIPE_SECRET_KEY"),
      status?.stripeConfigured ? "error" : "info",
    );
  }

  async function requestTopup(amountCents: number) {
    if (!isLive) {
      notify(dict.common.demoBanner, "info");
      return;
    }
    const res = await proxyJson<{ id: string; status: string }>("billing/topup-requests", {
      method: "POST",
      body: JSON.stringify({ amountCents, note: "Tenant top-up request" }),
    });
    if (!res.ok) {
      notify(res.error ?? "Could not create top-up request", "error");
      return;
    }
    notify("Top-up requested — waiting for platform approval", "success");
    const reqRes = await fetch("/api/proxy/billing/topup-requests", { cache: "no-store" });
    if (reqRes.ok) {
      const reqJson = await reqRes.json();
      setTopupRequests(reqJson.data ?? []);
    }
  }

  async function redeemVoucher() {
    if (!isLive) {
      notify(dict.common.demoBanner, "info");
      return;
    }
    const code = voucherCode.trim();
    if (code.length < 4) {
      notify("Enter a valid voucher code", "error");
      return;
    }
    const res = await fetch("/api/proxy/vouchers/redeem", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      notify(json?.error?.message ?? "Redeem failed", "error");
      return;
    }
    notify(`Credited €${((json.data?.creditCents ?? 0) / 100).toFixed(2)}`, "success");
    setVoucherCode("");
    const orgId = walletOrgId;
    if (orgId) {
      const tRes = await fetch(`/api/proxy/wallet/${orgId}/transactions?limit=20`, { cache: "no-store" });
      if (tRes.ok) {
        const tJson = await tRes.json();
        setTxns(tJson.data ?? []);
      }
    }
    const statusRes = await proxyJson<BillingStatus>("billing/status");
    if (statusRes.ok) setStatus(statusRes.data);
  }

  const leadText = status?.plan
    ? t(dict, "billingPage.currentPlan", { plan: status.plan })
    : bp.trialLead.replace("{plan}", "growth");

  const telephonyText = status?.telephonyConfigured
    ? t(dict, "billingPage.telephonyReady", { provider: status.telephonyProvider ?? "mock" })
    : bp.telephonyPending;

  const wallet = status?.wallet;

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={bp.eyebrow}
        title={bp.title}
        lead={`${leadText} · ${telephonyText}`}
        actions={
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.billing}
          />
        }
      />

      {!isLive ? <p className={shared.bannerDemo}>{dict.common.demoBanner}</p> : null}
      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {wallet?.lowBalance ? (
        <p className={shared.bannerLive} style={{ borderColor: "var(--danger, #c44)" }}>
          Low balance warning — available €{((wallet.availableCents ?? 0) / 100).toFixed(2)}. Top up below
          {status?.stripeConfigured ? " with Stripe" : " via voucher or ask your platform admin"}.
        </p>
      ) : null}

      <div className={shared.compactStats}>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>
            {wallet ? `€${(wallet.balanceCents / 100).toFixed(2)}` : "—"}
          </span>
          <span className={shared.compactStatLabel}>Wallet balance</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{status?.plan ?? "—"}</span>
          <span className={shared.compactStatLabel}>Plan</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{status?.billingMode ?? "—"}</span>
          <span className={shared.compactStatLabel}>Billing mode</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>
            {status?.minutesUsed ?? 0}/{status?.minutesIncluded ?? 0}
          </span>
          <span className={shared.compactStatLabel}>Minutes used</span>
        </article>
      </div>

      <section className={shared.panel} style={{ marginBottom: 16 }}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Wallet top-up</span>
        </div>
        <div className={shared.panelBody}>
          <p style={{ marginTop: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
            {status?.stripeConfigured
              ? "Pay with Stripe — balance is credited only after platform admin approves the paid request."
              : "Stripe is not configured. Request a top-up below; platform admin must approve before balance changes."}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {(status?.walletTopupAmountsCents?.length
              ? status.walletTopupAmountsCents
              : [2500, 5000, 10000, 25000, 50000]
            ).map((cents) => (
              <button
                key={cents}
                type="button"
                className={shared.btnPrimary}
                disabled={!isLive}
                onClick={() =>
                  void (status?.stripeConfigured ? walletTopup(cents) : requestTopup(cents))
                }
              >
                €{(cents / 100).toFixed(0)}
              </button>
            ))}
          </div>
          {topupRequests.length ? (
            <div className={shared.tableScroll} style={{ marginTop: 12 }}>
              <table className={shared.table}>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {topupRequests.map((r) => (
                    <tr key={r.id}>
                      <td>{new Date(r.createdAt).toLocaleString()}</td>
                      <td>€{((r.amountCents ?? 0) / 100).toFixed(2)}</td>
                      <td>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>

      <section className={shared.panel} style={{ marginBottom: 16 }}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Redeem voucher</span>
        </div>
        <div className={shared.panelBody} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            value={voucherCode}
            onChange={(e) => setVoucherCode(e.target.value)}
            placeholder="VOUCHER CODE"
            style={{ minWidth: 180 }}
            disabled={!isLive}
          />
          <button type="button" className={shared.btnPrimary} disabled={!isLive} onClick={() => void redeemVoucher()}>
            Redeem
          </button>
        </div>
      </section>

      <section className={shared.panel} style={{ marginBottom: 16 }}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Quotas (agents / admins / campaigns)</span>
        </div>
        <div className={shared.panelBody}>
          {!status?.quotas?.length ? (
            <p style={{ color: "var(--muted)" }}>No quota data yet.</p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={shared.table}>
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>Used</th>
                    <th>Limit</th>
                    <th>Remaining</th>
                    <th>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {status.quotas.map((q) => (
                    <tr key={q.resource}>
                      <td>{q.resource}</td>
                      <td>{q.used}</td>
                      <td>{q.unlimited ? "Unlimited" : q.limit}</td>
                      <td>{q.unlimited ? "—" : q.remaining}</td>
                      <td>
                        {q.source}
                        {q.softWarn ? " · warning" : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p style={{ marginTop: 8, fontSize: "0.85rem", color: "var(--muted)" }}>
            Creating an agent past the limit is blocked by the server even if the UI is bypassed.
            Role counts:{" "}
            {status?.roleCounts
              ? Object.entries(status.roleCounts)
                  .map(([k, v]) => `${k}=${v}`)
                  .join(", ")
              : "—"}
          </p>
        </div>
      </section>

      <section className={shared.panel} style={{ marginBottom: 16 }}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Package minutes</span>
        </div>
        <div className={shared.panelBody}>
          {!status?.packages?.length ? (
            <p style={{ color: "var(--muted)" }}>
              No package minute buckets. Calls bill the wallet (pay-per-use / hybrid). Ask Global Admin to grant packages.
            </p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={shared.table}>
                <thead>
                  <tr>
                    <th>Label</th>
                    <th>Remaining</th>
                    <th>Original</th>
                    <th>Scope</th>
                  </tr>
                </thead>
                <tbody>
                  {status.packages.map((p) => (
                    <tr key={p.id}>
                      <td>{p.label}</td>
                      <td>{p.remainingMinutes}</td>
                      <td>{p.originalMinutes}</td>
                      <td>{p.destinationScope || "any"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className={shared.panel} style={{ marginBottom: 16 }}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Invoices</span>
        </div>
        <div className={shared.panelBody}>
          {!invoices.length ? (
            <p style={{ color: "var(--muted)" }}>No invoices yet. Platform admin generates statements from wallet usage.</p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={shared.table}>
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Period</th>
                    <th>Usage</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td><code>{inv.number}</code></td>
                      <td>
                        {new Date(inv.periodStart).toLocaleDateString()} –{" "}
                        {new Date(inv.periodEnd).toLocaleDateString()}
                      </td>
                      <td>€{(inv.usageCents / 100).toFixed(2)}</td>
                      <td>€{(inv.totalCents / 100).toFixed(2)}</td>
                      <td>{inv.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className={shared.panel} style={{ marginBottom: 16 }}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Wallet transactions</span>
          {isLive && walletOrgId ? (
            <button
              type="button"
              className={shared.btnGhost}
              onClick={() => {
                window.open(
                  `/api/proxy/wallet/${encodeURIComponent(walletOrgId)}/transactions.csv`,
                  "_blank",
                  "noopener,noreferrer",
                );
              }}
            >
              Export CSV
            </button>
          ) : null}
        </div>
        <div className={shared.panelBody}>
          {!txns.length ? (
            <p style={{ color: "var(--muted)" }}>No wallet transactions yet.</p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={shared.table}>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Balance after</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {txns.map((txn) => (
                    <tr key={txn.id}>
                      <td>{new Date(txn.createdAt).toLocaleString()}</td>
                      <td>{txn.type}</td>
                      <td>€{(txn.amountCents / 100).toFixed(2)}</td>
                      <td>€{(txn.balanceAfterCents / 100).toFixed(2)}</td>
                      <td>{txn.description ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <div className={shared.cardGrid}>
        {DEFAULT_PLANS.filter((p) => p.code !== "enterprise").map((plan) => (
          <article key={plan.code} className={shared.card}>
            <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>{plan.name}</span>
            <span className={shared.statValue}>{(plan.priceCents / 100).toFixed(0)}€</span>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>
              {plan.maxAgents < 0 ? "Unlimited" : plan.maxAgents} agents · {plan.maxCampaigns < 0 ? "∞" : plan.maxCampaigns} campaigns ·{" "}
              {plan.includedMinutes} min
            </span>
            <button type="button" className={shared.btnPrimary} onClick={() => void checkout(plan.code)}>
              {status?.stripeConfigured ? bp.subscribe : bp.previewCheckout}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
