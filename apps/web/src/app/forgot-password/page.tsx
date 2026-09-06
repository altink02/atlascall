import { AuthLayout } from "@/components/auth/auth-layout";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import { ForgotPasswordForm } from "./forgot-form";

export default async function ForgotPasswordPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const a = dict.authPage;

  return (
    <AuthLayout
      locale={locale}
      languageLabel={dict.language}
      backLabel={dict.common.back}
      eyebrow={a.loginEyebrow}
      infoTitle="Password reset"
      infoLead="Requires SMTP under Integrations. We never invent email delivery."
      benefits={a.loginBenefits}
      infoFooter={a.loginInfoFooter}
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
