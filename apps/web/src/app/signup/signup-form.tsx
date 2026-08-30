"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "../page.module.css";

type Props = {
  title: string;
  selectedPlan: string;
  nameLabel: string;
  orgLabel: string;
  emailLabel: string;
  passwordLabel: string;
  submitLabel: string;
  demoLabel: string;
  loginPrompt: string;
  loginLink: string;
  registrationFailed: string;
  serverUnreachable: string;
  orgOptionalPlaceholder: string;
  noCharge: string;
};

export function SignupForm({
  title,
  selectedPlan,
  nameLabel,
  orgLabel,
  emailLabel,
  passwordLabel,
  submitLabel,
  demoLabel,
  loginPrompt,
  loginLink,
  registrationFailed,
  serverUnreachable,
  orgOptionalPlaceholder,
  noCharge,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          organizationName: organizationName || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? json?.message ?? registrationFailed);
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
      <p className={styles.authSubtitle}>{selectedPlan}</p>
      {error ? <p className={styles.authError}>{error}</p> : null}
      <label className={styles.authLabel}>
        {nameLabel}
        <input
          className={styles.authInput}
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          required
        />
      </label>
      <label className={styles.authLabel}>
        {orgLabel}
        <input
          className={styles.authInput}
          value={organizationName}
          onChange={(e) => setOrganizationName(e.target.value)}
          placeholder={orgOptionalPlaceholder}
        />
      </label>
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
          autoComplete="new-password"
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
        {loginPrompt}{" "}
        <Link href="/login">{loginLink}</Link>
      </p>
      <Link href="/api/demo/enter" className={styles.secondary}>
        {demoLabel}
      </Link>
      <p className={styles.fine}>{noCharge}</p>
    </form>
  );
}
