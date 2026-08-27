import Link from "next/link";
import styles from "../page.module.css";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDictionary, getLocale, t } from "@/i18n/get-dictionary";

type Props = {
  searchParams?: Promise<{ plan?: string }>;
};

export default async function SignupPage({ searchParams }: Props) {
  const params = (await searchParams) ?? {};
  const plan = params.plan ?? "growth";
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  return (
    <main className={styles.hero}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "1rem",
          alignItems: "center",
        }}
      >
        <Link href="/" className={styles.fine}>
          ← {dict.brand}
        </Link>
        <LanguageSwitcher locale={locale} label={dict.language} />
      </div>
      <h1
        className={styles.brand}
        style={{ fontSize: "clamp(2.2rem, 6vw, 3.4rem)" }}
      >
        {dict.signup.title}
      </h1>
      <p className={styles.tagline}>
        {t(dict, "signup.selectedPlan", { plan })} {dict.signup.body}
      </p>
      <div className={styles.ctaRow}>
        <Link href="/app" className={styles.primary}>
          {dict.signup.enterDemo}
        </Link>
        <Link href="/#pricing" className={styles.secondary}>
          {dict.signup.changePlan}
        </Link>
      </div>
      <p className={styles.fine}>{dict.signup.noCharge}</p>
    </main>
  );
}
