"use client";

import { useState } from "react";
import { ROLE_LABELS } from "@atlascall/rbac";
import type { Dictionary } from "@/i18n/types";
import { DEMO_USERS, type DemoUser } from "@/demo/seed";
import styles from "../app.module.css";

type Props = { dict: Dictionary };

export function UsersClient({ dict }: Props) {
  const [users, setUsers] = useState<DemoUser[]>(DEMO_USERS);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<DemoUser["role"]>("AGENT");

  function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setUsers((prev) => [
      {
        id: `u_${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        role,
        status: "invited",
      },
      ...prev,
    ]);
    setName("");
    setEmail("");
  }

  return (
    <>
      <section className={styles.panel}>
        <h2>{dict.usersPage.invite}</h2>
        <form className={styles.formGrid} onSubmit={invite}>
          <label>
            {dict.usersPage.colName}
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            {dict.usersPage.colEmail}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            {dict.usersPage.colRole}
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as DemoUser["role"])}
            >
              <option value="TENANT_ADMIN">{ROLE_LABELS.TENANT_ADMIN}</option>
              <option value="SUPERVISOR">{ROLE_LABELS.SUPERVISOR}</option>
              <option value="AGENT">{ROLE_LABELS.AGENT}</option>
            </select>
          </label>
          <button type="submit" className={styles.primaryBtn}>
            {dict.common.create}
          </button>
        </form>
      </section>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.usersPage.colName}</th>
            <th>{dict.usersPage.colEmail}</th>
            <th>{dict.usersPage.colRole}</th>
            <th>{dict.usersPage.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td>
              <td>{u.email}</td>
              <td>{ROLE_LABELS[u.role]}</td>
              <td>
                <span className={styles.statusPill}>
                  {u.status === "active" ? dict.common.active : "invited"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
