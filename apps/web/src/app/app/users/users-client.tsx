"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { ModuleInfo } from "@/components/module-info";
import type { Dictionary } from "@/i18n/types";
import type { AuthMode } from "@/auth/session-config";
import { DEMO_USERS, type DemoUser } from "@/demo/seed";
import { appHref } from "@/lib/nav/app-base-path";
import styles from "./users.module.css";

type Props = { dict: Dictionary; authMode: AuthMode };

type ApiUser = {
  id: string;
  name: string;
  email: string;
  role: DemoUser["role"];
  status: "active" | "invited" | "offline";
  integrationId?: string | null;
  callerIdId?: string | null;
};

type SipOption = { id: string; label: string };
type CallerOption = { id: string; label: string; e164: string };

function dedupeSipOptions(items: { id: string; definitionId?: string; name?: string; category?: string; enabled?: boolean }[]): SipOption[] {
  const sip = items.filter((i) => i.category === "sip" || i.definitionId?.startsWith("sip."));
  const byDef = new Map<string, SipOption>();
  for (const item of sip) {
    if (item.enabled === false) continue;
    const def = item.definitionId ?? item.id.split("__").pop() ?? item.id;
    const label = item.name ?? def;
    const isOrg = item.id.includes("__");
    const existing = byDef.get(def);
    if (!existing || (isOrg && !existing.id.includes("__"))) {
      byDef.set(def, { id: item.id, label: isOrg ? `${label} (assigned)` : label });
    }
  }
  return [...byDef.values()];
}

const ROLE_COLORS: Record<DemoUser["role"], string> = {
  TENANT_ADMIN: "#8b5cf6",
  SUPERVISOR: "#f59e0b",
  AGENT: "#2f6fed",
  VIEWER: "#64748b",
};

export function UsersClient({ dict, authMode }: Props) {
  const u = dict.usersPage;
  const c = dict.common;
  const mi = dict.moduleInfo;
  const roles = dict.roles;
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteByEmail, setInviteByEmail] = useState(false);
  const [role, setRole] = useState<DemoUser["role"]>("AGENT");
  const [filter, setFilter] = useState<"all" | DemoUser["role"]>("all");
  const [loading, setLoading] = useState(authMode === "real");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApiUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<DemoUser["role"]>("AGENT");
  const [editIntegrationId, setEditIntegrationId] = useState("");
  const [editCallerIdId, setEditCallerIdId] = useState("");
  const [sipOptions, setSipOptions] = useState<SipOption[]>([]);
  const [callerOptions, setCallerOptions] = useState<CallerOption[]>([]);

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

  useEffect(() => {
    if (authMode !== "real" || !editing) return;
    let cancelled = false;
    void (async () => {
      const [integRes, cliRes] = await Promise.all([
        fetch("/api/proxy/admin/integrations", { cache: "no-store" }),
        fetch("/api/proxy/caller-ids", { cache: "no-store" }),
      ]);
      if (cancelled) return;
      if (integRes.ok) {
        const json = (await integRes.json()) as {
          items?: { id: string; definitionId?: string; name?: string; category?: string; enabled?: boolean }[];
          data?: { items?: { id: string; definitionId?: string; name?: string; category?: string; enabled?: boolean }[] };
        };
        const list = json.items ?? json.data?.items ?? [];
        setSipOptions(dedupeSipOptions(list));
      }
      if (cliRes.ok) {
        const json = (await cliRes.json()) as {
          data?: { items?: { id: string; e164: string; label?: string | null; enabled?: boolean }[] };
        };
        const list = (json.data?.items ?? []).filter((c) => c.enabled !== false);
        setCallerOptions(
          list.map((c) => ({
            id: c.id,
            e164: c.e164,
            label: c.label ? `${c.label} (${c.e164})` : c.e164,
          })),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authMode, editing]);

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
    setMessage(null);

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

    if (!inviteByEmail && (!password || password.length < 8)) {
      setError(u.passwordMinError);
      return;
    }

    const res = await fetch("/api/proxy/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        role,
        ...(inviteByEmail ? { inviteByEmail: true } : { password }),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? u.createError);
      return;
    }
    setUsers((prev) => [json.data, ...prev]);
    if (json.data?.inviteEmailed) setMessage(u.inviteSent);
    setName("");
    setEmail("");
    setPassword("");
  }

  async function resendInvite(user: ApiUser) {
    if (authMode !== "real" || user.status !== "invited") return;
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/proxy/users/${user.id}/resend-invite`, { method: "POST" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message ?? u.resendInviteError);
      return;
    }
    setMessage(u.inviteSent);
  }

  async function saveEdit() {
    if (!editing || authMode === "demo") return;
    const res = await fetch(`/api/proxy/users/${editing.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: editName,
        role: editRole,
        integrationId: editIntegrationId || null,
        callerIdId: editCallerIdId || null,
      }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.error?.message ?? u.updateError);
      return;
    }
    const json = await res.json();
    setUsers((prev) => prev.map((x) => (x.id === editing.id ? json.data : x)));
    setEditing(null);
  }

  async function toggleActive(user: ApiUser) {
    if (authMode === "demo") return;
    const res = await fetch(`/api/proxy/users/${user.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: user.status !== "active" }),
    });
    if (res.ok) {
      const json = await res.json();
      setUsers((prev) => prev.map((x) => (x.id === user.id ? json.data : x)));
    }
  }

  function getInitials(n: string) {
    return n.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  }

  const filterLabels = {
    all: u.filterAll,
    TENANT_ADMIN: u.filterAdmins,
    SUPERVISOR: u.filterSupervisors,
    AGENT: u.filterAgents,
    VIEWER: roles.VIEWER,
  };

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.users}
        title={dict.usersPage.title ?? dict.nav.users}
        lead={u.subtitle ?? dict.usersPage.lead}
        actions={
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.users}
          />
        }
      />

      <div className={shared.compactStats}>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{users.filter((x) => x.status === "active").length}</span>
          <span className={shared.compactStatLabel}>{u.active}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{users.filter((x) => x.status === "invited").length}</span>
          <span className={shared.compactStatLabel}>{u.invited}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{users.length}</span>
          <span className={shared.compactStatLabel}>{u.teamMembers}</span>
        </article>
      </div>

      <p className={shared.bannerLive}>
        Team assignments are managed on the{" "}
        <Link href={appHref(authMode === "demo" ? "/demo/app" : "/app", "/teams")}>Teams page</Link>
        . Edit a user to assign their default SIP trunk and Caller ID (used for free dial when no
        campaign pin is set).
      </p>

      {error ? <p className={styles.errorMsg}>{error}</p> : null}
      {message ? <p className={shared.bannerLive}>{message}</p> : null}

      <div className={styles.inviteCard}>
        <div className={styles.inviteHeader}>
          <h2>{authMode === "real" ? (inviteByEmail ? u.inviteMember : u.createUser) : u.inviteMember}</h2>
        </div>
        <div className={styles.filterTabs} style={{ marginBottom: 12, padding: "0 16px" }}>
          {(
            [
              { role: "AGENT" as const, label: "+ Create Agent" },
              { role: "SUPERVISOR" as const, label: "+ Create Supervisor" },
              { role: "TENANT_ADMIN" as const, label: "+ Create Admin" },
            ] as const
          ).map((item) => (
            <button
              key={item.role}
              type="button"
              className={`${styles.filterTab} ${role === item.role ? styles.active : ""}`}
              onClick={() => setRole(item.role)}
            >
              {item.label}
            </button>
          ))}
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
              <label className={styles.formLabel} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={inviteByEmail}
                  onChange={(e) => setInviteByEmail(e.target.checked)}
                />
                {u.inviteByEmail}
              </label>
              <p className={styles.userEmail}>{u.inviteByEmailHint}</p>
            </div>
          ) : null}
          {authMode === "real" && !inviteByEmail ? (
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>{u.password}</label>
              <input className={styles.formInput} type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
            </div>
          ) : null}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>{u.colRole}</label>
            <select className={styles.formSelect} value={role} onChange={(e) => setRole(e.target.value as DemoUser["role"])}>
              <option value="TENANT_ADMIN">{roles.TENANT_ADMIN}</option>
              <option value="SUPERVISOR">{roles.SUPERVISOR}</option>
              <option value="AGENT">{roles.AGENT}</option>
              <option value="VIEWER">{roles.VIEWER}</option>
            </select>
          </div>
          <button type="submit" className={styles.primaryBtn} disabled={loading}>
            {inviteByEmail
              ? u.inviteMember
              : role === "AGENT"
                ? "Create Agent"
                : role === "SUPERVISOR"
                  ? "Create Supervisor"
                  : role === "VIEWER"
                    ? "Create Viewer"
                    : "Create Admin"}
          </button>
        </form>
      </div>

      {filteredUsers.length === 0 && !loading ? (
        <div className={shared.emptyState} style={{ marginBottom: 16 }}>
          <p>No agents yet</p>
          <p className={styles.userEmail}>Use + Create Agent above. Quotas are enforced by the server.</p>
        </div>
      ) : null}

      <div className={styles.membersCard}>
        <div className={styles.cardHeader}>
          <h2>{u.teamMembers} ({filteredUsers.length})</h2>
          <div className={styles.filterTabs}>
            {(["all", "TENANT_ADMIN", "SUPERVISOR", "AGENT", "VIEWER"] as const).map((f) => (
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
                <th>Telephony</th>
                <th>{u.colStatus}</th>
                <th>{u.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5}>{c.loading}</td></tr>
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
                    <td><span className={`${styles.roleBadge} ${roleBadgeClass(user.role)}`}>{roles[user.role]}</span></td>
                    <td>
                      <span className={styles.userEmail}>
                        {user.integrationId || user.callerIdId
                          ? [user.integrationId ? "SIP" : null, user.callerIdId ? "CLI" : null]
                              .filter(Boolean)
                              .join(" · ")
                          : "—"}
                      </span>
                    </td>
                    <td>
                      <span className={`${styles.statusPill} ${user.status === "active" ? styles.active : user.status === "invited" ? styles.invited : styles.offline}`}>
                        {user.status === "active" ? u.active : user.status === "invited" ? u.invited : u.offline}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button
                          className={styles.iconBtn}
                          title={u.editUser}
                          type="button"
                          onClick={() => {
                            setEditing(user);
                            setEditName(user.name);
                            setEditRole(user.role);
                            setEditIntegrationId(user.integrationId ?? "");
                            setEditCallerIdId(user.callerIdId ?? "");
                          }}
                        >
                          ✏️
                        </button>
                        <button
                          className={`${styles.iconBtn} ${styles.danger}`}
                          title={user.status === "active" ? u.deactivateUser : u.activateUser}
                          type="button"
                          onClick={() => void toggleActive(user)}
                        >
                          {user.status === "active" ? "⏸" : "▶"}
                        </button>
                        {authMode === "real" && user.status === "invited" ? (
                          <button
                            className={styles.iconBtn}
                            title={u.resendInvite}
                            type="button"
                            onClick={() => void resendInvite(user)}
                          >
                            ✉
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing ? (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className={styles.modal} role="dialog" aria-labelledby="edit-user-title">
            <h2 id="edit-user-title">{u.editUser}</h2>
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>{u.colName}</label>
              <input className={styles.formInput} value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>{u.colRole}</label>
              <select className={styles.formSelect} value={editRole} onChange={(e) => setEditRole(e.target.value as DemoUser["role"])}>
                <option value="TENANT_ADMIN">{roles.TENANT_ADMIN}</option>
                <option value="SUPERVISOR">{roles.SUPERVISOR}</option>
                <option value="AGENT">{roles.AGENT}</option>
                <option value="VIEWER">{roles.VIEWER}</option>
              </select>
            </div>
            {authMode === "real" ? (
              <>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Default SIP trunk</label>
                  <select
                    className={styles.formSelect}
                    value={editIntegrationId}
                    onChange={(e) => setEditIntegrationId(e.target.value)}
                  >
                    <option value="">Org / env default</option>
                    {sipOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Default Caller ID</label>
                  <select
                    className={styles.formSelect}
                    value={editCallerIdId}
                    onChange={(e) => setEditCallerIdId(e.target.value)}
                  >
                    <option value="">None</option>
                    {callerOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className={styles.userEmail}>
                    Used for free dial and test calls. Campaign pins still override when set.
                  </p>
                </div>
              </>
            ) : null}
            <div className={styles.formActions}>
              <button type="button" className={styles.primaryBtn} onClick={() => void saveEdit()}>{c.save}</button>
              <button type="button" className={shared.btnSecondary} onClick={() => setEditing(null)}>{c.cancel}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
