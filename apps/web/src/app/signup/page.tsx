import Link from "next/link";
import styles from "../page.module.css";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDictionary, getLocale, t } from "@/i18n/get-dictionary";
import { SignupForm } from "./signup-form";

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
      <div className={styles.topBar}>
        <Link href="/" className={styles.fine}>
          ← {dict.brand}
        </Link>
        <LanguageSwitcher locale={locale} label={dict.language} />
      </div>
      <SignupForm
        title={dict.signup.title}
        selectedPlan={`${t(dict, "signup.selectedPlan", { plan })} ${dict.signup.body}`}
        nameLabel={dict.usersPage.colName}
        orgLabel={dict.signup.orgName}
        emailLabel={dict.login.email}
        passwordLabel={dict.signup.password}
        submitLabel={dict.signup.createAccount}
        demoLabel={dict.signup.enterDemo}
        loginPrompt={dict.login.noAccount}
        loginLink={dict.login.submit}
        registrationFailed={dict.signup.registrationFailed}
        serverUnreachable={dict.signup.serverUnreachable}
        orgOptionalPlaceholder={dict.signup.orgOptionalPlaceholder}
        noCharge={dict.signup.noCharge}
      />
    </main>
  );
}
