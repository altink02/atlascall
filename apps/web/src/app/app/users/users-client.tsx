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
      .catch(() => setError("Could not load users. Is the API connected?"))
      .finally(() => setLoading(false));
  }, [authMode]);

  const filteredUsers = filter === "all" ? users : users.filter((u) => u.role === filter);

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
      setPassword("");
      return;
    }

    if (!password || password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    const res = await fetch("/api/proxy/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Failed to create user");
      return;
    }
    setUsers((prev) => [json.data, ...prev]);
    setName("");
    setEmail("");
    setPassword("");
  }

  function getInitials(name: string) {
    return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1>{dict.nav.users}</h1>
          <p>Manage team members, roles, and permissions</p>
        </div>
        <div className={styles.headerStats}>
          <div className={styles.statBadge}>
            <span className={styles.count}>{users.filter((u) => u.status === "active").length}</span>
            <span>Active</span>
          </div>
          <div className={styles.statBadge}>
            <span className={styles.count}>{users.filter((u) => u.status === "invited").length}</span>
            <span>Invited</span>
          </div>
        </div>
      </div>

      {error ? <p className={styles.errorMsg}>{error}</p> : null}

      <div className={styles.inviteCard}>
        <div className={styles.inviteHeader}>
          <h2>{authMode === "real" ? "Create User" : "Invite Team Member"}</h2>
        </div>
        <form className={styles.inviteForm} onSubmit={invite}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{dict.usersPage.colName}</label>
            <input
              className={styles.formInput}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              required
            />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{dict.usersPage.colEmail}</label>
            <input
              className={styles.formInput}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              required
            />
          </div>
          {authMode === "real" ? (
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Password</label>
              <input
                className={styles.formInput}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
          ) : null}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{dict.usersPage.colRole}</label>
            <select
              className={styles.formSelect}
              value={role}
              onChange={(e) => setRole(e.target.value as DemoUser["role"])}
            >
              <option value="TENANT_ADMIN">{ROLE_LABELS.TENANT_ADMIN}</option>
              <option value="SUPERVISOR">{ROLE_LABELS.SUPERVISOR}</option>
              <option value="AGENT">{ROLE_LABELS.AGENT}</option>
            </select>
          </div>
          <button type="submit" className={styles.primaryBtn} disabled={loading}>
            {dict.common.create}
          </button>
        </form>
      </div>

      <div className={styles.membersCard}>
        <div className={styles.cardHeader}>
          <h2>Team Members ({filteredUsers.length})</h2>
          <div className={styles.filterTabs}>
            {(["all", "TENANT_ADMIN", "SUPERVISOR", "AGENT"] as const).map((f) => (
              <button
                key={f}
                className={`${styles.filterTab} ${filter === f ? styles.active : ""}`}
                onClick={() => setFilter(f)}
                type="button"
              >
                {f === "all" ? "All" : f === "TENANT_ADMIN" ? "Admins" : f === "SUPERVISOR" ? "Supervisors" : "Agents"}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Member</th>
                <th>{dict.usersPage.colRole}</th>
                <th>{dict.usersPage.colStatus}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>{dict.common.loading}</td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className={styles.userCell}>
                        <div
                          className={styles.userAvatar}
                          style={{ background: `${ROLE_COLORS[u.role]}30`, color: ROLE_COLORS[u.role] }}
                        >
                          {getInitials(u.name)}
                        </div>
                        <div className={styles.userInfo}>
                          <span className={styles.userName}>{u.name}</span>
                          <span className={styles.userEmail}>{u.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`${styles.roleBadge} ${roleBadgeClass(u.role)}`}>
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td>
                      <span className={`${styles.statusPill} ${u.status === "active" ? styles.active : u.status === "invited" ? styles.invited : styles.offline}`}>
                        {u.status === "active" ? "Active" : u.status === "invited" ? "Invited" : "Offline"}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button className={styles.iconBtn} title="Edit user" type="button">
                          ✏️
                        </button>
                        <button className={`${styles.iconBtn} ${styles.danger}`} title="Remove user" type="button">
                          🗑️
                        </button>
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
