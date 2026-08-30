"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import styles from "@/components/auth/auth-layout.module.css";

type Props = {
  plan: string;
  labels: {
    stepIntro: string;
    stepBusiness: string;
    stepAccount: string;
    stepReview: string;
    title: string;
    introLead: string;
    planSelected: string;
    whatYouGet: string;
    accessItems: string[];
    paymentNote: string;
    continue: string;
    businessTitle: string;
    businessLead: string;
    companyName: string;
    businessLicense: string;
    firstName: string;
    lastName: string;
    nationalId: string;
    phone: string;
    country: string;
    accountTitle: string;
    accountLead: string;
    email: string;
    password: string;
    reviewTitle: string;
    reviewLead: string;
    submit: string;
    back: string;
    demoLabel: string;
    loginPrompt: string;
    loginLink: string;
    registrationFailed: string;
    serverUnreachable: string;
    loadingLabel: string;
    pendingApproval: string;
  };
};

type FormData = {
  organizationName: string;
  businessLicense: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  phone: string;
  country: string;
  email: string;
  password: string;
};

export function SignupForm({ plan, labels }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormData>({
    organizationName: "",
    businessLicense: "",
    firstName: "",
    lastName: "",
    nationalId: "",
    phone: "",
    country: "FR",
    email: "",
    password: "",
  });

  function update<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: `${form.firstName} ${form.lastName}`.trim(),
          email: form.email,
          password: form.password,
          organizationName: form.organizationName,
          planCode: plan,
          firstName: form.firstName,
          lastName: form.lastName,
          businessLicense: form.businessLicense,
          nationalId: form.nationalId,
          phone: form.phone,
          country: form.country,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const code = json?.error?.code;
        if (code === "ACCOUNT_PENDING") {
          setError(labels.pendingApproval);
          return;
        }
        setError(json?.error?.message ?? json?.message ?? labels.registrationFailed);
        return;
      }
      if (json?.data?.pendingApproval) {
        router.push("/signup/pending");
        router.refresh();
        return;
      }
      router.push("/app/billing");
      router.refresh();
    } catch {
      setError(labels.serverUnreachable);
    } finally {
      setLoading(false);
    }
  }

  const steps = [labels.stepIntro, labels.stepBusiness, labels.stepAccount, labels.stepReview];

  return (
    <>
      <div className={styles.steps} aria-hidden="true">
        {steps.map((_, i) => (
          <div
            key={i}
            className={i < step ? styles.stepDone : i === step ? styles.stepActive : styles.step}
          />
        ))}
      </div>

      {error ? <p className={styles.alertError} role="alert">{error}</p> : null}

      {step === 0 && (
        <>
          <h1 className={styles.formTitle}>{labels.title}</h1>
          <p className={styles.formSubtitle}>{labels.introLead}</p>
          <div className={styles.planBadge}>{labels.planSelected.replace("{plan}", plan)}</div>
          <div className={styles.accessBox}>
            <p className={styles.accessBoxTitle}>{labels.whatYouGet}</p>
            <ul>
              {labels.accessItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <p className={styles.alertWarn}>{labels.paymentNote}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} onClick={() => setStep(1)}>
              {labels.continue}
            </button>
            <Link href="/api/demo/enter" className={styles.btnSecondary}>
              {labels.demoLabel}
            </Link>
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <h1 className={styles.formTitle}>{labels.businessTitle}</h1>
          <p className={styles.formSubtitle}>{labels.businessLead}</p>
          <label className={styles.field}>
            <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.companyName}</span>
            <input className={styles.input} value={form.organizationName} onChange={(e) => update("organizationName", e.target.value)} required />
          </label>
          <label className={styles.field}>
            <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.businessLicense}</span>
            <input className={styles.input} value={form.businessLicense} onChange={(e) => update("businessLicense", e.target.value)} required />
            <span className={styles.fieldHint}>SIRET, company registration, or business license number</span>
          </label>
          <div className={styles.row2}>
            <label className={styles.field}>
              <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.firstName}</span>
              <input className={styles.input} value={form.firstName} onChange={(e) => update("firstName", e.target.value)} required />
            </label>
            <label className={styles.field}>
              <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.lastName}</span>
              <input className={styles.input} value={form.lastName} onChange={(e) => update("lastName", e.target.value)} required />
            </label>
          </div>
          <label className={styles.field}>
            <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.nationalId}</span>
            <input className={styles.input} value={form.nationalId} onChange={(e) => update("nationalId", e.target.value)} required />
          </label>
          <div className={styles.row2}>
            <label className={styles.field}>
              <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.phone}</span>
              <input className={styles.input} type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} required />
            </label>
            <label className={styles.field}>
              <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.country}</span>
              <select className={styles.input} value={form.country} onChange={(e) => update("country", e.target.value)}>
                <option value="FR">France</option>
                <option value="BE">Belgium</option>
                <option value="CH">Switzerland</option>
                <option value="AL">Albania</option>
                <option value="DE">Germany</option>
              </select>
            </label>
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} onClick={() => setStep(2)}>
              {labels.continue}
            </button>
            <button type="button" className={styles.btnGhost} onClick={() => setStep(0)}>
              {labels.back}
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className={styles.formTitle}>{labels.accountTitle}</h1>
          <p className={styles.formSubtitle}>{labels.accountLead}</p>
          <label className={styles.field}>
            <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.email}</span>
            <input className={styles.input} type="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
          </label>
          <label className={styles.field}>
            <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{labels.password}</span>
            <input className={styles.input} type="password" autoComplete="new-password" value={form.password} onChange={(e) => update("password", e.target.value)} minLength={8} required />
            <span className={styles.fieldHint}>Minimum 8 characters</span>
          </label>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} onClick={() => setStep(3)}>
              {labels.continue}
            </button>
            <button type="button" className={styles.btnGhost} onClick={() => setStep(1)}>
              {labels.back}
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <h1 className={styles.formTitle}>{labels.reviewTitle}</h1>
          <p className={styles.formSubtitle}>{labels.reviewLead}</p>
          <div className={styles.accessBox}>
            <ul>
              <li><strong>{labels.companyName}:</strong> {form.organizationName}</li>
              <li><strong>{labels.businessLicense}:</strong> {form.businessLicense}</li>
              <li><strong>{labels.firstName} / {labels.lastName}:</strong> {form.firstName} {form.lastName}</li>
              <li><strong>{labels.email}:</strong> {form.email}</li>
              <li><strong>Plan:</strong> {plan}</li>
            </ul>
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} disabled={loading} onClick={onSubmit}>
              {loading ? labels.loadingLabel : labels.submit}
            </button>
            <button type="button" className={styles.btnGhost} onClick={() => setStep(2)} disabled={loading}>
              {labels.back}
            </button>
          </div>
        </>
      )}

      <p className={styles.formFine}>
        {labels.loginPrompt}{" "}
        <Link href="/login">{labels.loginLink}</Link>
      </p>
    </>
  );
}

export function SignupFormWrapper(props: Omit<Props, "plan">) {
  const params = useSearchParams();
  const plan = params.get("plan") ?? "growth";
  return <SignupForm {...props} plan={plan} />;
}
