"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import type { AuthMode } from "@/auth/session-config";
import type { Dictionary } from "@/i18n/types";
import styles from "./platform.module.css";

type Tab =
  | "approvals"
  | "clients"
  | "users"
  | "providers"
  | "health"
  | "support"
  | "audit"
  | "profile";

type PendingRegistration = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  organization?: {
    id: string;
    name: string;
    slug: string;
    country: string;
    businessProfile?: Record<string, unknown> | null;
    createdAt: string;
  } | null;
  businessProfile?: Record<string, unknown> | null;
};

type Organization = {
  id: string;
  name: string;
  slug: string;
  country: string;
  manualSuspend: boolean;
  planCode: string | null;
  userCount: number;
  leadCount: number;
  status: string;
  businessProfile?: Record<string, unknown> | null;
  createdAt: string;
};

type PlatformUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
  registrationStatus: string;
  organization?: { id: string; name: string; slug: string } | null;
  lastLoginAt: string | null;
  createdAt: string;
};

type Profile = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

type AuditEntry = {
  id: string;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
};

type SupportTicket = {
  id: string;
  subject: string;
  organizationName: string;
  contactEmail: string;
  status: string;
  unreadByAdmin?: boolean;
  updatedAt: string;
};

type ProviderDefinition = {
  id: string;
  category: string;
  name: string;
  description: string;
  adapterImplemented: boolean;
};

type HealthComponent = {
  name: string;
  status: string;
  detail?: string;
  checkedAt: string;
};

type SystemHealth = {
  status: string;
  version: string;
  components: HealthComponent[];
  checkedAt: string;
};

type Props = {
  dict: Dictionary;
  authMode: AuthMode;
};

const API = "/api/proxy";

export function PlatformConsole({ dict, authMode }: Props) {
  const p = dict.platform;
  const [tab, setTab] = useState<Tab>("approvals");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [pending, setPending] = useState<PendingRegistration[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [providers, setProviders] = useState<ProviderDefinition[]>([]);
  const [health, setHealth] = useState<SystemHealth | null>(null);

  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [editUser, setEditUser] = useState<PlatformUser | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);

  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [tenantForm, setTenantForm] = useState({
    name: "",
    slug: "",
    planCode: "growth",
    adminEmail: "",
    adminName: "",
    adminPassword: "",
    country: "FR",
  });

  const isReal = authMode === "real";

  const loadPending = useCallback(async () => {
    if (!isReal) {
      setPending([]);
      return;
    }
    const res = await fetch(`${API}/platform/registrations`, { cache: "no-store" });
    if (!res.ok) throw new Error("load pending");
    const json = await res.json();
    setPending(json.data ?? []);
  }, [isReal]);

  const loadOrgs = useCallback(async () => {
    if (!isReal) {
      setOrgs([]);
      return;
    }
    const res = await fetch(`${API}/platform/organizations`, { cache: "no-store" });
    if (!res.ok) throw new Error("load orgs");
    const json = await res.json();
    setOrgs(json.data ?? []);
  }, [isReal]);

  const loadUsers = useCallback(async () => {
    if (!isReal) {
      setUsers([]);
      return;
    }
    const res = await fetch(`${API}/platform/users`, { cache: "no-store" });
    if (!res.ok) throw new Error("load users");
    const json = await res.json();
    setUsers(json.data ?? []);
  }, [isReal]);

  const loadAudit = useCallback(async () => {
    if (!isReal) {
      setAuditLogs([]);
      return;
    }
    const res = await fetch(`${API}/audit/logs?limit=100`, { cache: "no-store" });
    if (!res.ok) throw new Error("load audit");
    const json = await res.json();
    setAuditLogs(json.data ?? []);
  }, [isReal]);

  const loadSupport = useCallback(async () => {
    if (!isReal) {
      setSupportTickets([]);
      return;
    }
    const res = await fetch(`${API}/support/tickets`, { cache: "no-store" });
    if (!res.ok) throw new Error("load support");
    const json = await res.json();
    setSupportTickets(json.data ?? []);
  }, [isReal]);

  const loadProviders = useCallback(async () => {
    if (!isReal) {
      setProviders([]);
      return;
    }
    const res = await fetch(`${API}/admin/integrations/catalog`, { cache: "no-store" });
    if (!res.ok) throw new Error("load providers");
    const json = (await res.json()) as {
      integrations?: ProviderDefinition[];
      data?: { integrations?: ProviderDefinition[] };
    };
    setProviders(json.integrations ?? json.data?.integrations ?? []);
  }, [isReal]);

  const loadHealth = useCallback(async () => {
    if (!isReal) {
      setHealth(null);
      return;
    }
    const res = await fetch(`${API}/health`, { cache: "no-store" });
    if (!res.ok) throw new Error("load health");
    setHealth((await res.json()) as SystemHealth);
  }, [isReal]);

  const loadProfile = useCallback(async () => {
    if (!isReal) {
      setProfile({ id: "demo", email: "admin@demo.local", name: "Platform Admin", role: "PLATFORM_SUPER_ADMIN", createdAt: new Date().toISOString() });
      setProfileName("Platform Admin");
      setProfileEmail("admin@demo.local");
      return;
    }
    const meRes = await fetch("/api/auth/me", { cache: "no-store" });
    if (!meRes.ok) throw new Error("load profile");
    const json = await meRes.json();
    const me = json.data as Profile;
    setProfile(me);
    setProfileName(me.name);
    setProfileEmail(me.email);
  }, [isReal]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadPending(), loadOrgs(), loadUsers()]);
      if (tab === "profile") await loadProfile();
      if (tab === "audit") await loadAudit();
      if (tab === "support") await loadSupport();
      if (tab === "providers") await loadProviders();
      if (tab === "health") await loadHealth();
    } catch {
      setError(p.loadError);
    } finally {
      setLoading(false);
    }
  }, [loadPending, loadOrgs, loadUsers, loadProfile, loadAudit, loadSupport, loadProviders, loadHealth, tab, p.loadError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (tab === "profile") void loadProfile();
    if (tab === "audit") void loadAudit();
    if (tab === "support") void loadSupport();
    if (tab === "providers") void loadProviders();
    if (tab === "health") void loadHealth();
  }, [tab, loadProfile, loadAudit, loadSupport, loadProviders, loadHealth]);

  async function approve(userId: string) {
    setMessage("");
    setError("");
    const res = await fetch(`${API}/platform/registrations/${userId}/approve`, { method: "POST" });
    if (!res.ok) {
      setError(p.approveFailed);
      return;
    }
    setMessage(p.approved);
    await refresh();
  }

  async function reject(userId: string) {
    if (!rejectReason.trim()) return;
    setMessage("");
    setError("");
    const res = await fetch(`${API}/platform/registrations/${userId}/reject`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: rejectReason }),
    });
    if (!res.ok) {
      setError(p.rejectFailed);
      return;
    }
    setRejectId(null);
    setRejectReason("");
    setMessage(p.rejected);
    await refresh();
  }

  async function toggleSuspend(org: Organization) {
    const res = await fetch(`${API}/platform/organizations/${org.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ manualSuspend: !org.manualSuspend }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    setMessage(org.manualSuspend ? p.orgActivated : p.orgSuspended);
    await loadOrgs();
  }

  async function saveUser() {
    if (!editUser) return;
    setGeneratedPassword(null);
    const res = await fetch(`${API}/platform/users/${editUser.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: editEmail, name: editName, role: editRole }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    if (resetPassword.length >= 8) {
      const pwRes = await fetch(`${API}/platform/users/${editUser.id}/reset-password`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPassword: resetPassword }),
      });
      if (!pwRes.ok) {
        setError(p.passwordResetFailed);
        return;
      }
      setGeneratedPassword(resetPassword);
      setResetPassword("");
    }
    setMessage(p.userSaved);
    setEditUser(null);
    await loadUsers();
  }

  function generateTempPassword() {
    const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#";
    let pw = "";
    for (let i = 0; i < 14; i++) pw += chars[Math.floor(Math.random() * chars.length)];
    setResetPassword(pw);
  }

  async function saveProfile() {
    setMessage("");
    setError("");
    if (!isReal) {
      setMessage(p.demoProfileNote);
      return;
    }
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: profileName, email: profileEmail }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    setMessage(p.profileSaved);
    await loadProfile();
  }

  async function changePassword() {
    setMessage("");
    setError("");
    if (!isReal) {
      setMessage(p.demoProfileNote);
      return;
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      setError(p.passwordChangeFailed);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setMessage(p.passwordChanged);
  }

  async function createTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!isReal) {
      setMessage(p.demoCreateNote);
      return;
    }
    const res = await fetch(`${API}/platform/tenants`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(tenantForm),
    });
    if (!res.ok) {
      setError(p.createFailed);
      return;
    }
    setMessage(p.tenantCreated);
    setTenantForm({ name: "", slug: "", planCode: "growth", adminEmail: "", adminName: "", adminPassword: "", country: "FR" });
    await refresh();
  }

  function profileFields(reg: PendingRegistration) {
    const bp = (reg.businessProfile ?? reg.organization?.businessProfile ?? {}) as Record<string, string>;
    return [
      { label: p.fieldCompany, value: reg.organization?.name },
      { label: p.fieldEmail, value: reg.email },
      { label: p.fieldName, value: reg.name },
      { label: p.fieldLicense, value: bp.businessLicense },
      { label: p.fieldNationalId, value: bp.nationalId },
      { label: p.fieldPhone, value: bp.phone },
      { label: p.fieldCountry, value: bp.country ?? reg.organization?.country },
      { label: p.fieldPlan, value: bp.planCode },
    ].filter((f) => f.value);
  }

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: "approvals", label: p.tabApprovals, badge: pending.length },
    { id: "clients", label: p.tabClients, badge: orgs.length },
    { id: "users", label: p.tabUsers, badge: users.length },
    { id: "providers", label: "Providers", badge: providers.length },
    { id: "health", label: "System health" },
    { id: "support", label: p.tabSupport, badge: supportTickets.filter((t) => t.unreadByAdmin).length || supportTickets.length },
    { id: "audit", label: p.tabAudit, badge: auditLogs.length },
    { id: "profile", label: p.tabProfile },
  ];

  return (
    <>
      {!isReal ? <p className={styles.demoBanner}>{p.demoModeBanner}</p> : null}
      <p className={styles.policyBanner}>{p.policyBanner}</p>
      <p className={styles.passwordNote}>{p.passwordHashNote}</p>

      {error ? <p className={styles.error}>{error}</p> : null}
      {message ? <p className={styles.success}>{message}</p> : null}

      <div className={shared.toolbar}>
        <div className={shared.toolbarLeftScroll} role="tablist" aria-label={p.title}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? shared.chipActive : shared.chip}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.badge !== undefined && t.badge > 0 ? ` (${t.badge})` : ""}
            </button>
          ))}
        </div>
        <button type="button" className={shared.btnSecondary} onClick={() => void refresh()} disabled={loading}>
          {loading ? dict.common.loading : dict.common.refresh}
        </button>
      </div>

      <div className={shared.compactStats}>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{pending.length}</span>
          <span className={shared.compactStatLabel}>{p.tabApprovals}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{orgs.length}</span>
          <span className={shared.compactStatLabel}>{p.tabClients}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{users.length}</span>
          <span className={shared.compactStatLabel}>{p.tabUsers}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{supportTickets.filter((t) => t.unreadByAdmin).length}</span>
          <span className={shared.compactStatLabel}>{p.tabSupport}</span>
        </article>
      </div>

      {tab === "approvals" && (
        <>
          {pending.length === 0 ? (
            <div className={shared.emptyState}>
              <p>{p.noPending}</p>
            </div>
          ) : (
            pending.map((reg) => (
              <article key={reg.id} className={styles.card}>
                <header className={styles.cardHead}>
                  <div>
                    <strong>{reg.organization?.name ?? reg.name}</strong>
                    <div className={styles.muted}>{reg.email}</div>
                    <div className={styles.muted}>{p.registeredAt}: {new Date(reg.createdAt).toLocaleString()}</div>
                  </div>
                  <div className={styles.cardActions}>
                    <button type="button" className={shared.btnPrimary} onClick={() => void approve(reg.id)}>
                      {p.approve}
                    </button>
                    <button type="button" className={shared.btnDanger} onClick={() => setRejectId(reg.id)}>
                      {p.reject}
                    </button>
                  </div>
                </header>
                <dl className={styles.detailGrid}>
                  {profileFields(reg).map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {rejectId === reg.id ? (
                  <div className={styles.rejectBox}>
                    <textarea
                      className={styles.textarea}
                      placeholder={p.rejectReasonPlaceholder}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={2}
                    />
                    <div className={styles.cardActions}>
                      <button type="button" className={shared.btnDanger} onClick={() => void reject(reg.id)}>
                        {p.confirmReject}
                      </button>
                      <button type="button" className={shared.btnSecondary} onClick={() => setRejectId(null)}>
                        {dict.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </>
      )}

      {tab === "clients" && (
        <>
          <section className={shared.panel}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>{p.createTenant}</span>
            </div>
            <div className={shared.panelBody}>
              <form className={styles.formGrid} onSubmit={createTenant}>
                <label>{p.formName}<input className={shared.input} value={tenantForm.name} onChange={(e) => setTenantForm({ ...tenantForm, name: e.target.value })} required /></label>
                <label>{p.formSlug}<input className={shared.input} value={tenantForm.slug} onChange={(e) => setTenantForm({ ...tenantForm, slug: e.target.value.toLowerCase() })} required pattern="[a-z0-9-]+" /></label>
                <label>{p.formPlan}
                  <select className={shared.input} value={tenantForm.planCode} onChange={(e) => setTenantForm({ ...tenantForm, planCode: e.target.value })}>
                    <option value="starter">Starter</option>
                    <option value="growth">Growth</option>
                    <option value="scale">Scale</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </label>
                <label>{p.formAdminName}<input className={shared.input} value={tenantForm.adminName} onChange={(e) => setTenantForm({ ...tenantForm, adminName: e.target.value })} required /></label>
                <label>{p.formAdminEmail}<input className={shared.input} type="email" value={tenantForm.adminEmail} onChange={(e) => setTenantForm({ ...tenantForm, adminEmail: e.target.value })} required /></label>
                <label>{p.formAdminPassword}<input className={shared.input} type="text" value={tenantForm.adminPassword} onChange={(e) => setTenantForm({ ...tenantForm, adminPassword: e.target.value })} required minLength={8} /></label>
                <button type="submit" className={`${shared.btnPrimary} ${styles.formSubmit}`}>{dict.common.create}</button>
              </form>
            </div>
          </section>

          <div className={shared.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{p.colOrg}</th>
                  <th>{p.colPlan}</th>
                  <th>{p.colUsers}</th>
                  <th>{p.colLeads}</th>
                  <th>{p.colStatus}</th>
                  <th>{p.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((o) => (
                  <tr key={o.id}>
                    <td><strong>{o.name}</strong><div className={styles.muted}>{o.slug}</div></td>
                    <td>{o.planCode ?? "—"}</td>
                    <td>{o.userCount}</td>
                    <td>{o.leadCount}</td>
                    <td><span className={o.manualSuspend ? styles.badgeWarn : styles.badgeOk}>{o.manualSuspend ? p.suspended : p.active}</span></td>
                    <td>
                      <button type="button" className={shared.btnSecondary} onClick={() => void toggleSuspend(o)}>
                        {o.manualSuspend ? p.activate : p.suspend}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "users" && (
        <div className={shared.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{p.colUserName}</th>
                <th>{p.colEmail}</th>
                <th>{p.colRole}</th>
                <th>{p.colOrg}</th>
                <th>{p.colRegStatus}</th>
                <th>{p.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.role}</td>
                  <td>{u.organization?.name ?? "—"}</td>
                  <td>{u.registrationStatus}{!u.active ? ` (${p.inactive})` : ""}</td>
                  <td>
                    <button
                      type="button"
                      className={shared.btnSecondary}
                      onClick={() => {
                        setEditUser(u);
                        setEditEmail(u.email);
                        setEditName(u.name);
                        setEditRole(u.role);
                        setResetPassword("");
                        setGeneratedPassword(null);
                      }}
                    >
                      {p.manage}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "support" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.tabSupport}</span></div>
          <div className={shared.panelBody}>
            {supportTickets.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No tenant support tickets yet." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{p.fieldCompany}</th>
                      <th>Subject</th>
                      <th>{p.colEmail}</th>
                      <th>{p.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supportTickets.map((t) => (
                      <tr key={t.id}>
                        <td>{t.organizationName}</td>
                        <td>{t.subject}</td>
                        <td>{t.contactEmail}</td>
                        <td>{t.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "providers" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Provider catalog</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Available integration adapters. “Adapter pending” means configuration can be stored,
              but live provider operations are not implemented.
            </p>
            {providers.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No providers returned by the catalog." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>Category</th>
                      <th>Adapter</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {providers.map((provider) => (
                      <tr key={provider.id}>
                        <td><strong>{provider.name}</strong><div className={styles.muted}>{provider.id}</div></td>
                        <td>{provider.category}</td>
                        <td>
                          <span className={provider.adapterImplemented ? styles.badgeOk : styles.badgeWarn}>
                            {provider.adapterImplemented ? "Implemented" : "Pending"}
                          </span>
                        </td>
                        <td>{provider.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "health" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>System health</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.healthNotice}>
              <strong>Health check (non-billable) — does not place a live call.</strong>
              {" "}It checks internal component availability only.
            </p>
            {!health ? (
              <p className={styles.muted}>{isReal ? "Health data is unavailable." : p.demoModeBanner}</p>
            ) : (
              <>
                <p className={styles.muted}>
                  Overall: <strong>{health.status}</strong> · version {health.version} · checked{" "}
                  {new Date(health.checkedAt).toLocaleString()}
                </p>
                <div className={shared.tableScroll}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Status</th>
                        <th>Detail</th>
                        <th>Checked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {health.components.map((component) => (
                        <tr key={component.name}>
                          <td>{component.name}</td>
                          <td>
                            <span className={component.status === "healthy" ? styles.badgeOk : styles.badgeWarn}>
                              {component.status}
                            </span>
                          </td>
                          <td>{component.detail ?? "—"}</td>
                          <td>{new Date(component.checkedAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.tabAudit}</span></div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Audit output is metadata-only. Integration secrets and authorization values are redacted and are not displayed here.
            </p>
            {auditLogs.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No audit entries yet." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{p.registeredAt}</th>
                      <th>{p.colEmail}</th>
                      <th>Action</th>
                      <th>Entity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{new Date(log.createdAt).toLocaleString()}</td>
                        <td>{log.userEmail}</td>
                        <td>{log.action}</td>
                        <td>{log.entityType} · {log.entityId.slice(0, 8)}…</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "profile" && (
        <div className={styles.profileGrid}>
          <section className={shared.panel}>
            <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.myProfile}</span></div>
            <div className={shared.panelBody}>
              <label className={styles.field}>{p.colUserName}
                <input className={shared.input} value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </label>
              <label className={styles.field}>{p.colEmail}
                <input className={shared.input} type="email" value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} />
              </label>
              {profile ? <p className={styles.muted}>{p.roleLabel}: {profile.role}</p> : null}
              <button type="button" className={shared.btnPrimary} onClick={() => void saveProfile()}>{dict.common.save}</button>
            </div>
          </section>
          <section className={shared.panel}>
            <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.changePassword}</span></div>
            <div className={shared.panelBody}>
              <label className={styles.field}>{p.currentPassword}
                <input className={shared.input} type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
              </label>
              <label className={styles.field}>{p.newPassword}
                <input className={shared.input} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} />
              </label>
              <button type="button" className={shared.btnPrimary} onClick={() => void changePassword()}>{p.changePassword}</button>
            </div>
          </section>
        </div>
      )}

      {editUser ? (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setEditUser(null)}>
          <div className={styles.modal} role="dialog" aria-labelledby="edit-user-title">
            <h2 id="edit-user-title">{p.editUser}: {editUser.name}</h2>
            <label className={styles.field}>{p.colUserName}
              <input className={shared.input} value={editName} onChange={(e) => setEditName(e.target.value)} />
            </label>
            <label className={styles.field}>{p.colEmail}
              <input className={shared.input} type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </label>
            <label className={styles.field}>{p.colRole}
              <select className={shared.input} value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                <option value="TENANT_ADMIN">TENANT_ADMIN</option>
                <option value="SUPERVISOR">SUPERVISOR</option>
                <option value="AGENT">AGENT</option>
                <option value="PLATFORM_SUPER_ADMIN">PLATFORM_SUPER_ADMIN</option>
              </select>
            </label>
            <label className={styles.field}>{p.resetPassword}
              <div className={styles.passwordRow}>
                <input className={shared.input} type="text" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} minLength={8} placeholder={p.newPasswordPlaceholder} />
                <button type="button" className={shared.btnSecondary} onClick={generateTempPassword}>{p.generatePassword}</button>
              </div>
            </label>
            {generatedPassword ? <p className={styles.success}>{p.passwordSetNote.replace("{password}", generatedPassword)}</p> : null}
            <div className={styles.cardActions}>
              <button type="button" className={shared.btnPrimary} onClick={() => void saveUser()}>{dict.common.save}</button>
              <button type="button" className={shared.btnSecondary} onClick={() => setEditUser(null)}>{dict.common.cancel}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
