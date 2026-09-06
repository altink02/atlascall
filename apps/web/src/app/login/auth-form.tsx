"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "@/components/auth/auth-layout.module.css";

type Props = {
  title: string;
  subtitle: string;
  emailLabel: string;
  passwordLabel: string;
  submitLabel: string;
  demoLabel: string;
  demoHint: string;
  signupPrompt: string;
  signupLink: string;
  loginFailed: string;
  serverUnreachable: string;
  loadingLabel: string;
  errorExpired?: string;
  nextPath?: string;
};

export function AuthForm({
  title,
  subtitle,
  emailLabel,
  passwordLabel,
  submitLabel,
  demoLabel,
  demoHint,
  signupPrompt,
  signupLink,
  loginFailed,
  serverUnreachable,
  loadingLabel,
  errorExpired,
  nextPath,
}: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(errorExpired ?? null);
  const [loading, setLoading] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/auth/status", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (json?.data?.maintenanceMode && json?.data?.maintenanceMessage) {
          setMaintenanceMessage(String(json.data.maintenanceMessage));
        }
      } catch {
        /* ignore — login still works when status is down */
      }
    })();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? json?.message ?? loginFailed);
        setLoading(false);
        return;
      }
      // Hard navigation so Set-Cookie is committed before /app RSC auth runs.
      const dest =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/app";
      window.location.assign(dest);
    } catch {
      setError(serverUnreachable);
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className={styles.formTitle}>{title}</h1>
      <p className={styles.formSubtitle}>{subtitle}</p>
      {maintenanceMessage ? (
        <p className={styles.alertError} role="status">
          {maintenanceMessage}
        </p>
      ) : null}
      {error ? <p className={styles.alertError} role="alert">{error}</p> : null}
      <form onSubmit={onSubmit}>
        <label className={styles.field}>
          <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{emailLabel}</span>
          <input
            className={styles.input}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className={styles.field}>
          <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>{passwordLabel}</span>
          <input
            className={styles.input}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
        </label>
        <p className={styles.formFine} style={{ marginTop: "-0.35rem" }}>
          <Link href="/forgot-password">Forgot password?</Link>
        </p>
        <div className={styles.actions}>
          <button type="submit" className={styles.btnPrimary} disabled={loading}>
            {loading ? loadingLabel : submitLabel}
          </button>
        </div>
      </form>
      <p className={styles.formFine}>
        {signupPrompt}{" "}
        <Link href="/signup">{signupLink}</Link>
      </p>
      <div className={styles.divider}>or</div>
      <Link href="/api/demo/enter" className={styles.btnSecondary}>
        {demoLabel}
      </Link>
      <p className={styles.formFine}>{demoHint}</p>
    </>
  );
}
