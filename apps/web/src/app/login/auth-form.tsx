"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "../page.module.css";

type Props = {
  title: string;
  subtitle: string;
  emailLabel: string;
  passwordLabel: string;
  submitLabel: string;
  demoLabel: string;
  signupPrompt: string;
  signupLink: string;
  loginFailed: string;
  serverUnreachable: string;
  errorExpired?: string | undefined;
};

export function AuthForm({
  title,
  subtitle,
  emailLabel,
  passwordLabel,
  submitLabel,
  demoLabel,
  signupPrompt,
  signupLink,
  loginFailed,
  serverUnreachable,
  errorExpired,
}: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(errorExpired ?? null);
  const [loading, setLoading] = useState(false);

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
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError(serverUnreachable);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className={styles.authForm} onSubmit={onSubmit}>
      <h1 className={styles.authTitle}>{title}</h1>
      <p className={styles.authSubtitle}>{subtitle}</p>
      {error ? <p className={styles.authError}>{error}</p> : null}
      <label className={styles.authLabel}>
        {emailLabel}
        <input
          className={styles.authInput}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className={styles.authLabel}>
        {passwordLabel}
        <input
          className={styles.authInput}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
      </label>
      <button type="submit" className={styles.btnPrimary} disabled={loading}>
        {loading ? "…" : submitLabel}
      </button>
      <p className={styles.authFine}>
        {signupPrompt}{" "}
        <Link href="/signup">{signupLink}</Link>
      </p>
      <Link href="/api/demo/enter" className={styles.secondary}>
        {demoLabel}
      </Link>
    </form>
  );
}
