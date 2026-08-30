import { Suspense } from "react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import { SignupFormWrapper } from "./signup-form";

export default async function SignupPage() {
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
      <Suspense fallback={<p>{dict.common.loading}</p>}>
        <SignupFormWrapper
          labels={{
            stepIntro: s.stepIntro,
            stepBusiness: s.stepBusiness,
            stepAccount: s.stepAccount,
            stepReview: s.stepReview,
            title: s.title,
            introLead: s.introLead,
            planSelected: s.planSelected,
            whatYouGet: s.whatYouGet,
            accessItems: s.accessItems,
            paymentNote: s.paymentNote,
            continue: s.continue,
            businessTitle: s.businessTitle,
            businessLead: s.businessLead,
            companyName: s.companyName,
            businessLicense: s.businessLicense,
            firstName: s.firstName,
            lastName: s.lastName,
            nationalId: s.nationalId,
            phone: s.phone,
            country: s.country,
            accountTitle: s.accountTitle,
            accountLead: s.accountLead,
            email: dict.login.email,
            password: dict.signup.password,
            reviewTitle: s.reviewTitle,
            reviewLead: s.reviewLead,
            submit: dict.signup.createAccount,
            back: s.back,
            demoLabel: dict.signup.enterDemo,
            loginPrompt: dict.login.noAccount,
            loginLink: dict.login.submit,
            registrationFailed: dict.signup.registrationFailed,
            serverUnreachable: dict.signup.serverUnreachable,
            loadingLabel: dict.common.loading,
            pendingApproval: s.pendingApproval,
          }}
        />
      </Suspense>
    </AuthLayout>
  );
}
