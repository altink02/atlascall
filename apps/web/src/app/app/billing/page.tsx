import { DEFAULT_PLANS, evaluateEntitlements } from "@atlascall/billing";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { t } from "@/i18n/get-dictionary";
import shared from "@/components/module-page.module.css";
import styles from "../app.module.css";

export default async function BillingPage() {
  const { locale, dict, role } = await getAppContext();
  const entitlements = evaluateEntitlements({
    organizationId: "org_demo",
    planCode: "growth",
    status: "trialing",
    seatsUsed: 0,
    didsUsed: 0,
    minutesUsed: 0,
  });

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/billing">
      <div className={shared.page}>
        <header className={shared.hero}>
          <div>
            <p className={shared.eyebrow}>Subscription · Usage</p>
            <h1 className={shared.heroTitle}>{dict.billingPage.title}</h1>
            <p className={shared.heroLead}>
              {t(dict, "billingPage.trialLead", { plan: entitlements.planCode })}{" "}
              {t(dict, "billingPage.dialingEnabled", {
                value: entitlements.dialingEnabled ? dict.common.yes : dict.common.no,
              })}
            </p>
          </div>
        </header>
        <div className={styles.metrics}>
          {DEFAULT_PLANS.filter((p) => p.code !== "enterprise").map((plan) => (
            <article key={plan.code}>
              <h2>{plan.name}</h2>
              <p className={styles.metricValue}>{(plan.priceCents / 100).toFixed(0)}€</p>
              <p>
                {plan.includedSeats} {dict.common.agents} · {plan.includedDids} DID ·{" "}
                {plan.includedMinutes} {dict.common.minutes}
              </p>
            </article>
          ))}
        </div>
        <p className={shared.heroLead}>{dict.billingPage.stripeNote}</p>
      </div>
    </AppShell>
  );
}
