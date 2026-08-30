import Link from "next/link";
import { AuthLayout } from "@/components/auth/auth-layout";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import styles from "@/components/auth/auth-layout.module.css";

export default async function SignupPendingPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const s = dict.signupPage;

  return (
    <AuthLayout
      locale={locale}
      languageLabel={dict.language}
      brand={dict.brand}
      backLabel={dict.common.back}
      eyebrow={s.eyebrow}
      infoTitle={s.infoTitle}
      infoLead={s.infoLead}
      benefits={s.benefits}
      infoFooter={s.infoFooter}
    >
      <h1 className={styles.formTitle}>{s.pendingTitle}</h1>
      <p className={styles.formSubtitle}>{s.pendingLead}</p>
      <p className={styles.alertWarn}>{s.pendingNote}</p>
      <div className={styles.actions}>
        <Link href="/login" className={styles.btnPrimary}>
          {s.pendingBackLogin}
        </Link>
      </div>
    </AuthLayout>
  );
}
