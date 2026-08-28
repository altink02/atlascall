"use client";

import { useState } from "react";
import { ROLE_LABELS } from "@atlascall/rbac";
import type { Dictionary } from "@/i18n/types";
import { DEMO_USERS, type DemoUser } from "@/demo/seed";
import styles from "./users.module.css";

type Props = { dict: Dictionary };

const ROLE_COLORS: Record<DemoUser["role"], string> = {
  TENANT_ADMIN: "#8b5cf6",
  SUPERVISOR: "#f59e0b",
  AGENT: "#2f6fed",
};

export function UsersClient({ dict }: Props) {
  const [users, setUsers] = useState<DemoUser[]>(DEMO_USERS);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<DemoUser["role"]>("AGENT");
  const [filter, setFilter] = useState<"all" | DemoUser["role"]>("all");

  const filteredUsers = filter === "all" ? users : users.filter((u) => u.role === filter);

  const roleBadgeClass = (r: DemoUser["role"]) => {
    if (r === "TENANT_ADMIN") return styles.admin;
    if (r === "SUPERVISOR") return styles.supervisor;
    return styles.agent;
  };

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

  function getInitials(name: string) {
    return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  }

  return (
    <div className={styles.page}>
      {/* Header */}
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

      {/* Invite Card */}
      <div className={styles.inviteCard}>
        <div className={styles.inviteHeader}>
          <h2>Invite Team Member</h2>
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
          <button type="submit" className={styles.primaryBtn}>
            {dict.common.create}
          </button>
        </form>
      </div>

      {/* Team Members Table */}
      <div className={styles.membersCard}>
        <div className={styles.cardHeader}>
          <h2>Team Members ({filteredUsers.length})</h2>
          <div className={styles.filterTabs}>
            <button
              className={`${styles.filterTab} ${filter === "all" ? styles.active : ""}`}
              onClick={() => setFilter("all")}
            >
              All
            </button>
            <button
              className={`${styles.filterTab} ${filter === "TENANT_ADMIN" ? styles.active : ""}`}
              onClick={() => setFilter("TENANT_ADMIN")}
            >
              Admins
            </button>
            <button
              className={`${styles.filterTab} ${filter === "SUPERVISOR" ? styles.active : ""}`}
              onClick={() => setFilter("SUPERVISOR")}
            >
              Supervisors
            </button>
            <button
              className={`${styles.filterTab} ${filter === "AGENT" ? styles.active : ""}`}
              onClick={() => setFilter("AGENT")}
            >
              Agents
            </button>
          </div>
        </div>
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
            {filteredUsers.map((u) => (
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
                    <button className={styles.iconBtn} title="Edit user">
                      ✏️
                    </button>
                    <button className={`${styles.iconBtn} ${styles.danger}`} title="Remove user">
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
