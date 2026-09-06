import { Suspense } from "react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import { ResetPasswordForm } from "./reset-form";

export default async function ResetPasswordPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const a = dict.authPage;

  return (
    <AuthLayout
      locale={locale}
      languageLabel={dict.language}
      backLabel={dict.common.back}
      eyebrow={a.loginEyebrow}
      infoTitle="Set a new password"
      infoLead="Use the one-time link from your email. Tokens expire after one hour."
      benefits={a.loginBenefits}
      infoFooter={a.loginInfoFooter}
    >
      <Suspense fallback={<p>Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
