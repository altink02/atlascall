"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "@/components/auth/auth-layout.module.css";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? json?.message ?? "Request failed");
        setLoading(false);
        return;
      }
      setOk(
        json?.data?.emailed
          ? "Check your inbox for a reset link (valid 1 hour)."
          : "If that account exists and SMTP is configured, a reset email was sent.",
      );
    } catch {
      setError("Server unreachable");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className={styles.formTitle}>Forgot password</h1>
      <p className={styles.formSubtitle}>We will email a reset link if SMTP is configured.</p>
      {error ? <p className={styles.alertError} role="alert">{error}</p> : null}
      {ok ? <p className={styles.formFine} role="status">{ok}</p> : null}
      <form onSubmit={onSubmit}>
        <label className={styles.field}>
          <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>Email</span>
          <input
            className={styles.input}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.btnPrimary} disabled={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </div>
      </form>
      <p className={styles.formFine}>
        <Link href="/login">Back to login</Link>
      </p>
    </>
  );
}
