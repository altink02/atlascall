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

type Props = { dict: Dictionary; authMode: AuthMode };

export function BillingClient({ dict, authMode }: Props) {
  const bp = dict.billingPage;
  const mi = dict.moduleInfo;
  const { notify } = useToast();
  const isLive = authMode === "real";
  const [status, setStatus] = useState<{
    plan: string | null;
    stripeConfigured?: boolean;
    telephonyConfigured?: boolean;
    telephonyProvider?: string;
  } | null>(isLive ? null : DEMO_BILLING_STATUS);

  useEffect(() => {
    if (!isLive) {
      setStatus(DEMO_BILLING_STATUS);
      return;
    }
    void (async () => {
      const res = await proxyJson<typeof status>("billing/status");
      if (res.ok) setStatus(res.data);
      else notify(res.error ?? "Failed to load billing status", "error");
    })();
  }, [isLive]);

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

  const leadText = status?.plan
    ? t(dict, "billingPage.currentPlan", { plan: status.plan })
    : bp.trialLead.replace("{plan}", "growth");

  const telephonyText = status?.telephonyConfigured
    ? t(dict, "billingPage.telephonyReady", { provider: status.telephonyProvider ?? "mock" })
    : bp.telephonyPending;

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

      <div className={shared.cardGrid}>
        {DEFAULT_PLANS.filter((p) => p.code !== "enterprise").map((plan) => (
          <article key={plan.code} className={shared.card}>
            <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>{plan.name}</span>
            <span className={shared.statValue}>{(plan.priceCents / 100).toFixed(0)}€</span>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>
              {plan.includedSeats} {dict.common.agents} · {plan.includedDids} DID · {plan.includedMinutes} {dict.common.minutes}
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
