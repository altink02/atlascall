"use client";

import { useState, useTransition } from "react";
import { DEMO_TENANTS } from "@atlascall/rbac";
import type { Dictionary } from "@/i18n/types";
import styles from "../app/app.module.css";

type Tenant = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  agents: number;
  status: string;
};

type Props = {
  dict: Dictionary;
};

export function PlatformConsole({ dict }: Props) {
  const [tenants, setTenants] = useState<Tenant[]>([...DEMO_TENANTS]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [plan, setPlan] = useState("growth");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function statusLabel(s: string) {
    if (s === "active") return dict.common.active;
    if (s === "suspended") return dict.common.suspended;
    return dict.common.trialing;
  }

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !slug.trim() || !email.trim()) return;
    startTransition(() => {
      const id = `org_${slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "")}`;
      setTenants((prev) => [
        {
          id,
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          plan,
          agents: 0,
          status: "trialing",
        },
        ...prev,
      ]);
      setNote(
        `${dict.platform.createdNote} Admin: ${email.trim()} → ${name.trim()}`,
      );
      setName("");
      setSlug("");
      setEmail("");
    });
  }

  return (
    <>
      <p className={styles.chip}>{dict.platform.youArePlatform}</p>
      <section className={styles.panel}>
        <h2>{dict.platform.createTenant}</h2>
        <form className={styles.formGrid} onSubmit={onCreate}>
          <label>
            {dict.platform.formName}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Acme Call Center"
            />
          </label>
          <label>
            {dict.platform.formSlug}
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
              placeholder="acme"
            />
          </label>
          <label>
            {dict.platform.formPlan}
            <select value={plan} onChange={(e) => setPlan(e.target.value)}>
              <option value="starter">Starter</option>
              <option value="growth">Growth</option>
              <option value="scale">Scale</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </label>
          <label>
            {dict.platform.formAdminEmail}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="admin@acme.example"
            />
          </label>
          <button type="submit" className={styles.primaryBtn} disabled={pending}>
            {dict.common.create}
          </button>
        </form>
        {note ? <p className={styles.noteOk}>{note}</p> : null}
      </section>

      <h2 className={styles.sectionTitle}>{dict.platform.tenantsTitle}</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.platform.colOrg}</th>
            <th>{dict.platform.colPlan}</th>
            <th>{dict.platform.colAgents}</th>
            <th>{dict.platform.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          {tenants.map((t) => (
            <tr key={t.id}>
              <td>
                <strong>{t.name}</strong>
                <div className={styles.mutedSmall}>{t.slug}</div>
              </td>
              <td>{t.plan}</td>
              <td>{t.agents}</td>
              <td>
                <span className={styles.statusPill}>{statusLabel(t.status)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </>
  );
}
