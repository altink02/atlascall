"use client";

import { useEffect, useState } from "react";
import { ROLE_LABELS } from "@atlascall/rbac";
import type { Dictionary } from "@/i18n/types";
import type { AuthMode } from "@/auth/session-config";
import { DEMO_USERS, type DemoUser } from "@/demo/seed";
import styles from "./users.module.css";

type Props = { dict: Dictionary; authMode: AuthMode };

type ApiUser = {
  id: string;
  name: string;
  email: string;
  role: DemoUser["role"];
  status: "active" | "invited" | "offline";
};

const ROLE_COLORS: Record<DemoUser["role"], string> = {
  TENANT_ADMIN: "#8b5cf6",
  SUPERVISOR: "#f59e0b",
  AGENT: "#2f6fed",
};

export function UsersClient({ dict, authMode }: Props) {
  const u = dict.usersPage;
  const c = dict.common;
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<DemoUser["role"]>("AGENT");
  const [filter, setFilter] = useState<"all" | DemoUser["role"]>("all");
  const [loading, setLoading] = useState(authMode === "real");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authMode === "demo") {
      setUsers(DEMO_USERS);
      setLoading(false);
      return;
    }
    fetch("/api/proxy/users")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load users");
        const json = await res.json();
        setUsers(json.data ?? []);
      })
      .catch(() => setError(u.loadError))
      .finally(() => setLoading(false));
  }, [authMode, u.loadError]);

  const filteredUsers = filter === "all" ? users : users.filter((x) => x.role === filter);

  const roleBadgeClass = (r: DemoUser["role"]) => {
    if (r === "TENANT_ADMIN") return styles.admin;
    if (r === "SUPERVISOR") return styles.supervisor;
    return styles.agent;
  };

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setError(null);

    if (authMode === "demo") {
      setUsers((prev) => [
        { id: `u_${Date.now()}`, name: name.trim(), email: email.trim(), role, status: "invited" },
        ...prev,
      ]);
      setName("");
      setEmail("");
      setPassword("");
      return;
    }

    if (!password || password.length < 8) {
      setError(u.passwordMinError);
      return;
    }

    const res = await fetch("/api/proxy/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? u.createError);
      return;
    }
    setUsers((prev) => [json.data, ...prev]);
    setName("");
    setEmail("");
    setPassword("");
  }

  function getInitials(n: string) {
    return n.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  }

  const filterLabels = {
    all: u.filterAll,
    TENANT_ADMIN: u.filterAdmins,
    SUPERVISOR: u.filterSupervisors,
    AGENT: u.filterAgents,
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1>{dict.nav.users}</h1>
          <p>{u.subtitle}</p>
        </div>
        <div className={styles.headerStats}>
          <div className={styles.statBadge}>
            <span className={styles.count}>{users.filter((x) => x.status === "active").length}</span>
            <span>{u.active}</span>
          </div>
          <div className={styles.statBadge}>
            <span className={styles.count}>{users.filter((x) => x.status === "invited").length}</span>
            <span>{u.invited}</span>
          </div>
        </div>
      </div>

      {error ? <p className={styles.errorMsg}>{error}</p> : null}

      <div className={styles.inviteCard}>
        <div className={styles.inviteHeader}>
          <h2>{authMode === "real" ? u.createUser : u.inviteMember}</h2>
        </div>
        <form className={styles.inviteForm} onSubmit={invite}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{u.colName}</label>
            <input className={styles.formInput} value={name} onChange={(e) => setName(e.target.value)} placeholder={u.fullNamePlaceholder} required />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{u.colEmail}</label>
            <input className={styles.formInput} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {authMode === "real" ? (
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>{u.password}</label>
              <input className={styles.formInput} type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
            </div>
          ) : null}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{u.colRole}</label>
            <select className={styles.formSelect} value={role} onChange={(e) => setRole(e.target.value as DemoUser["role"])}>
              <option value="TENANT_ADMIN">{ROLE_LABELS.TENANT_ADMIN}</option>
              <option value="SUPERVISOR">{ROLE_LABELS.SUPERVISOR}</option>
              <option value="AGENT">{ROLE_LABELS.AGENT}</option>
            </select>
          </div>
          <button type="submit" className={styles.primaryBtn} disabled={loading}>{c.create}</button>
        </form>
      </div>

      <div className={styles.membersCard}>
        <div className={styles.cardHeader}>
          <h2>{u.teamMembers} ({filteredUsers.length})</h2>
          <div className={styles.filterTabs}>
            {(["all", "TENANT_ADMIN", "SUPERVISOR", "AGENT"] as const).map((f) => (
              <button key={f} className={`${styles.filterTab} ${filter === f ? styles.active : ""}`} onClick={() => setFilter(f)} type="button">
                {filterLabels[f]}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{u.colMember}</th>
                <th>{u.colRole}</th>
                <th>{u.colStatus}</th>
                <th>{u.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4}>{c.loading}</td></tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className={styles.userCell}>
                        <div className={styles.userAvatar} style={{ background: `${ROLE_COLORS[user.role]}30`, color: ROLE_COLORS[user.role] }}>
                          {getInitials(user.name)}
                        </div>
                        <div className={styles.userInfo}>
                          <span className={styles.userName}>{user.name}</span>
                          <span className={styles.userEmail}>{user.email}</span>
                        </div>
                      </div>
                    </td>
                    <td><span className={`${styles.roleBadge} ${roleBadgeClass(user.role)}`}>{ROLE_LABELS[user.role]}</span></td>
                    <td>
                      <span className={`${styles.statusPill} ${user.status === "active" ? styles.active : user.status === "invited" ? styles.invited : styles.offline}`}>
                        {user.status === "active" ? u.active : user.status === "invited" ? u.invited : u.offline}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button className={styles.iconBtn} title={u.editUser} type="button">✏️</button>
                        <button className={`${styles.iconBtn} ${styles.danger}`} title={u.removeUser} type="button">🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
