import { AuthLayout } from "@/components/auth/auth-layout";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import { AuthForm } from "./auth-form";

type Props = {
  searchParams?: Promise<{ expired?: string; next?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const params = (await searchParams) ?? {};
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const a = dict.authPage;

  return (
    <AuthLayout
      locale={locale}
      languageLabel={dict.language}
      backLabel={dict.common.back}
      eyebrow={a.loginEyebrow}
      infoTitle={a.loginInfoTitle}
      infoLead={a.loginInfoLead}
      benefits={a.loginBenefits}
      infoFooter={a.loginInfoFooter}
    >
      <AuthForm
        title={dict.login.title}
        subtitle={dict.login.subtitle}
        emailLabel={dict.login.email}
        passwordLabel={dict.login.password}
        submitLabel={dict.login.submit}
        demoLabel={dict.signup.enterDemo}
        demoHint={a.demoHint}
        signupPrompt={dict.login.noAccount}
        signupLink={dict.login.createAccount}
        loginFailed={dict.login.loginFailed}
        serverUnreachable={dict.login.serverUnreachable}
        loadingLabel={dict.common.loading}
        {...(params.expired ? { errorExpired: dict.login.sessionExpired } : {})}
        {...(params.next ? { nextPath: params.next } : {})}
      />
    </AuthLayout>
  );
}
