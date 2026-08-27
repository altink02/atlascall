import Link from "next/link";
import { DEFAULT_PLANS, evaluateEntitlements } from "@atlascall/billing";
import styles from "../app.module.css";

export default function BillingPage() {
  const entitlements = evaluateEntitlements({
    organizationId: "org_demo",
    planCode: "growth",
    status: "trialing",
    seatsUsed: 0,
    didsUsed: 0,
    minutesUsed: 0,
  });

  return (
    <div className={styles.shell}>
      <aside className={styles.aside}>
        <Link href="/" className={styles.brand}>
          AtlasCall
        </Link>
        <nav aria-label="Application">
          <Link href="/app">Tableau de bord</Link>
          <Link href="/app/numbers">Numéros</Link>
          <Link href="/app/billing">Abonnement</Link>
        </nav>
      </aside>
      <main className={styles.main}>
        <h1>Abonnement</h1>
        <p className={styles.lead}>
          Essai local · plan {entitlements.planCode}. Dialing enabled:{" "}
          <strong>{entitlements.dialingEnabled ? "oui" : "non"}</strong>
        </p>
        <div className={styles.metrics}>
          {DEFAULT_PLANS.filter((p) => p.code !== "enterprise").map((plan) => (
            <article key={plan.code}>
              <h2>{plan.name}</h2>
              <p className={styles.metricValue}>
                {(plan.priceCents / 100).toFixed(0)}€
              </p>
              <p>
                {plan.includedSeats} agents · {plan.includedDids} DID ·{" "}
                {plan.includedMinutes} min
              </p>
            </article>
          ))}
        </div>
        <p className={styles.lead} style={{ marginTop: "1.5rem" }}>
          Stripe Customer Portal + webhooks signés : Phase C2. Les prix sont
          calculés côté serveur — jamais depuis le navigateur.
        </p>
      </main>
    </div>
  );
}
