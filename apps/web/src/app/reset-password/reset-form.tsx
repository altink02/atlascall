"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import styles from "@/components/auth/auth-layout.module.css";

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = useMemo(() => params.get("token") ?? "", [params]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Missing reset token. Open the link from your email.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? json?.message ?? "Reset failed");
        setLoading(false);
        return;
      }
      setOk(true);
    } catch {
      setError("Server unreachable");
    } finally {
      setLoading(false);
    }
  }

  if (ok) {
    return (
      <>
        <h1 className={styles.formTitle}>Password updated</h1>
        <p className={styles.formSubtitle}>You can sign in with your new password.</p>
        <p className={styles.formFine}>
          <Link href="/login">Go to login</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.formTitle}>Choose a new password</h1>
      <p className={styles.formSubtitle}>Enter a new password for your account.</p>
      {error ? <p className={styles.alertError} role="alert">{error}</p> : null}
      <form onSubmit={onSubmit}>
        <label className={styles.field}>
          <span className={`${styles.fieldLabel} ${styles.fieldRequired}`}>New password</span>
          <input
            className={styles.input}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.btnPrimary} disabled={loading || !token}>
            {loading ? "Saving…" : "Update password"}
          </button>
        </div>
      </form>
      <p className={styles.formFine}>
        <Link href="/forgot-password">Request a new link</Link>
      </p>
    </>
  );
}
