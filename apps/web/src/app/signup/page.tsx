import Link from "next/link";
import styles from "../page.module.css";

type Props = {
  searchParams?: Promise<{ plan?: string }>;
};

export default async function SignupPage({ searchParams }: Props) {
  const params = (await searchParams) ?? {};
  const plan = params.plan ?? "growth";

  return (
    <main className={styles.hero}>
      <Link href="/" className={styles.fine}>
        ← AtlasCall
      </Link>
      <h1 className={styles.brand} style={{ fontSize: "clamp(2.2rem, 6vw, 3.4rem)" }}>
        Créer votre espace
      </h1>
      <p className={styles.tagline}>
        Offre sélectionnée : <strong>{plan}</strong>. Le checkout Stripe et la
        création de tenant arrivent juste après l&apos;auth (Phase C2/C3). Pour
        l&apos;instant, explorez la démo locale.
      </p>
      <div className={styles.ctaRow}>
        <Link href="/app" className={styles.primary}>
          Entrer en mode démo
        </Link>
        <Link href="/#pricing" className={styles.secondary}>
          Changer d&apos;offre
        </Link>
      </div>
      <p className={styles.fine}>
        Aucune carte n&apos;est débitée ici tant que Stripe n&apos;est pas
        configuré (`STRIPE_SECRET_KEY`).
      </p>
    </main>
  );
}
