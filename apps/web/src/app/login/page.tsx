import Link from "next/link";
import styles from "../page.module.css";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDictionary, getLocale, t } from "@/i18n/get-dictionary";
import { AuthForm } from "./auth-form";

type Props = {
  searchParams?: Promise<{ expired?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const params = (await searchParams) ?? {};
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
      <AuthForm
        title={dict.login.title}
        subtitle={dict.login.subtitle}
        emailLabel={dict.login.email}
        passwordLabel={dict.login.password}
        submitLabel={dict.login.submit}
        demoLabel={dict.signup.enterDemo}
        signupPrompt={dict.login.noAccount}
        signupLink={dict.login.createAccount}
        loginFailed={dict.login.loginFailed}
        serverUnreachable={dict.login.serverUnreachable}
        errorExpired={params.expired ? dict.login.sessionExpired : undefined}
      />
    </main>
  );
}
