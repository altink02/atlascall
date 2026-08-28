"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { DEMO_USERS } from "@/demo/seed";

const ROLES = ["TENANT_ADMIN", "SUPERVISOR", "AGENT"] as const;
type Role = typeof ROLES[number];

const ROLE_COLORS: Record<Role, string> = {
  TENANT_ADMIN: "#8b5cf6",
  SUPERVISOR: "#3b82f6",
  AGENT: "#22c55e",
};

type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "invited";
  lastLogin?: string;
  createdAt: string;
};

const DEMO_TEAMS = [
  { id: "t1", name: "Sales Team Paris", agents: 3, leads: 89 },
  { id: "t2", name: "Outbound B2B", agents: 5, leads: 142 },
];

export default function UsersPage() {
  const { locale, dict, role: currentRole } = getAppContext();
  const [users] = useState<User[]>(DEMO_USERS as unknown as User[]);
  const [activeTab, setActiveTab] = useState<"users" | "teams">("users");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("AGENT");

  const handleInvite = () => {
    if (!inviteEmail) return;
    console.log("Inviting:", { email: inviteEmail, role: inviteRole });
    setInviteEmail("");
    setShowInvite(false);
  };

  return (
    <AppShell dict={dict} locale={locale} role={currentRole} active="/app/users">
      <div style={{ maxWidth: 900 }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem" }}>Users & Teams</h1>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
              Manage agents, teams, and role assignments
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={() => setShowInvite(true)}
              style={{ padding: "0.45rem 1rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "var(--accent)", color: "#fff", cursor: "pointer", font: "inherit", fontWeight: 600, fontSize: "0.88rem" }}
              type="button"
            >
              + Invite User
            </button>
            <button
              style={{ padding: "0.45rem 1rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "transparent", color: "var(--fg)", cursor: "pointer", font: "inherit", fontWeight: 600, fontSize: "0.88rem" }}
              type="button"
            >
              + New Team
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem" }}>
          {(["users", "teams"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.5rem",
                border: `1px solid ${activeTab === tab ? "var(--accent)" : "var(--line)"}`,
                background: activeTab === tab ? "var(--accent)" : "transparent",
                color: activeTab === tab ? "#fff" : "var(--fg)",
                font: "inherit",
                fontSize: "0.88rem",
                fontWeight: 600,
                cursor: "pointer",
                textTransform: "capitalize",
              }}
              type="button"
            >
              {tab === "users" ? `Users (${users.length})` : `Teams (${DEMO_TEAMS.length})`}
            </button>
          ))}
        </div>

        {/* Users Tab */}
        {activeTab === "users" && (
          <>
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden", overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 600 }}>
                <thead>
                  <tr>
                    {["Name", "Email", "Role", "Status", "Last Login", "Actions"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((user, i) => (
                    <tr key={user.id} style={{ borderBottom: i < users.length - 1 ? "1px solid var(--line)" : "none" }}>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                          <div style={{ width: 32, height: 32, borderRadius: "50%", background: ROLE_COLORS[user.role] || "var(--accent)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.82rem", flexShrink: 0 }}>
                            {user.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                          </div>
                          <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{user.name}</span>
                        </div>
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem", color: "var(--muted)", fontSize: "0.85rem" }}>{user.email}</td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "0.2rem 0.5rem", borderRadius: "999px", border: `1px solid ${ROLE_COLORS[user.role]}`, color: ROLE_COLORS[user.role], background: `${ROLE_COLORS[user.role]}18` }}>
                          {user.role.replace("TENANT_", "").replace("_", " ")}
                        </span>
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "0.2rem 0.5rem", borderRadius: "999px", border: `1px solid ${user.status === "active" ? "#22c55e" : "#f59e0b"}`, color: user.status === "active" ? "#22c55e" : "#f59e0b", background: user.status === "active" ? "#22c55e18" : "#f59e0b18" }}>
                          {user.status}
                        </span>
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem", color: "var(--muted)", fontSize: "0.85rem" }}>
                        {user.lastLogin || "Never"}
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <div style={{ display: "flex", gap: "0.3rem" }}>
                          <button style={{ width: 28, height: 28, borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.8rem" }} type="button">✏️</button>
                          <button style={{ width: 28, height: 28, borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.8rem" }} type="button">🔑</button>
                          <button style={{ width: 28, height: 28, borderRadius: "0.35rem", border: "1px solid #ef4444", background: "transparent", cursor: "pointer", fontSize: "0.8rem", color: "#ef4444" }} type="button">🗑</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Role permissions summary */}
            <h2 style={{ margin: "1.5rem 0 0.75rem", fontSize: "1rem" }}>Role Permissions</h2>
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Permission", ...ROLES.map((r) => r.replace("TENANT_", "").replace("_", " "))].map((h) => (
                      <th key={h} style={{ textAlign: "center", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { perm: "Dashboard", admin: true, sup: true, agent: true },
                    { perm: "Lead Management", admin: true, sup: true, agent: false },
                    { perm: "Lead Import", admin: true, sup: false, agent: false },
                    { perm: "Campaign Management", admin: true, sup: false, agent: false },
                    { perm: "Agent Desktop", admin: true, sup: true, agent: true },
                    { perm: "Live Wallboard", admin: true, sup: true, agent: false },
                    { perm: "Recordings Review", admin: true, sup: true, agent: false },
                    { perm: "Reports", admin: true, sup: true, agent: true },
                    { perm: "User Management", admin: true, sup: false, agent: false },
                    { perm: "Integrations", admin: true, sup: false, agent: false },
                    { perm: "Billing", admin: true, sup: false, agent: false },
                  ].map((row, i) => (
                    <tr key={row.perm} style={{ borderBottom: i < 10 ? "1px solid var(--line)" : "none" }}>
                      <td style={{ padding: "0.6rem 0.85rem", fontSize: "0.85rem", fontWeight: 500 }}>{row.perm}</td>
                      {[row.admin, row.sup, row.agent].map((val, j) => (
                        <td key={j} style={{ padding: "0.6rem 0.85rem", textAlign: "center" }}>
                          {val ? (
                            <span style={{ color: "#22c55e", fontSize: "1rem" }}>✓</span>
                          ) : (
                            <span style={{ color: "var(--line)", fontSize: "1rem" }}>—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Teams Tab */}
        {activeTab === "teams" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "0.85rem" }}>
            {DEMO_TEAMS.map((team) => (
              <div key={team.id} style={{ padding: "1rem", borderRadius: "0.75rem", border: "1px solid var(--line)", background: "var(--panel)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
                  <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700 }}>{team.name}</h3>
                  <div style={{ display: "flex", gap: "0.3rem" }}>
                    <button style={{ width: 26, height: 26, borderRadius: "0.3rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.75rem" }} type="button">✏️</button>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  {[
                    { label: "Agents", value: team.agents },
                    { label: "Assigned Leads", value: team.leads },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid var(--line)", textAlign: "center" }}>
                      <div style={{ fontSize: "1.1rem", fontWeight: 700 }}>{value}</div>
                      <div style={{ fontSize: "0.68rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: "0.75rem" }}>
                  <p style={{ margin: "0 0 0.35rem", fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Members</p>
                  <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                    {["Marie", "Luc", "Sofia"].slice(0, team.agents).map((name) => (
                      <span key={name} style={{ display: "flex", alignItems: "center", gap: "0.3rem", padding: "0.2rem 0.5rem", borderRadius: "999px", border: "1px solid var(--line)", fontSize: "0.78rem" }}>
                        <div style={{ width: 18, height: 18, borderRadius: "50%", background: "var(--accent)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.6rem", fontWeight: 700 }}>
                          {name[0]}
                        </div>
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Invite Modal */}
      {showInvite && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "1rem", backdropFilter: "blur(4px)" }}
          onClick={(e) => e.target === e.currentTarget && setShowInvite(false)}
        >
          <div style={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "0.9rem", width: "100%", maxWidth: 420, boxShadow: "0 20px 60px rgba(0,0,0,0.4)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1rem 1.25rem", borderBottom: "1px solid var(--line)" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700 }}>Invite User</h2>
              <button
                onClick={() => setShowInvite(false)}
                style={{ width: 30, height: 30, borderRadius: "0.4rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.9rem", display: "flex", alignItems: "center", justifyContent: "center" }}
                type="button"
              >
                ✕
              </button>
            </div>
            <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                <label style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--muted)" }}>Email Address *</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="agent@company.com"
                  style={{ height: "2.5rem", padding: "0 0.7rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "color-mix(in srgb, var(--bg) 60%, transparent)", color: "var(--fg)", font: "inherit", fontSize: "0.88rem" }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                <label style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--muted)" }}>Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as Role)}
                  style={{ height: "2.5rem", padding: "0 0.5rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "var(--panel)", color: "var(--fg)", font: "inherit", fontSize: "0.88rem" }}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r.replace("TENANT_", "").replace("_", " ")}</option>
                  ))}
                </select>
              </div>
              <div style={{ padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid var(--line)", background: "color-mix(in srgb, var(--accent) 8%, transparent)", fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.5 }}>
                An invitation email will be sent. The user must accept within 7 days. Permissions will be set according to the selected role.
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", padding: "0.75rem 1.25rem", borderTop: "1px solid var(--line)", justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowInvite(false)}
                style={{ padding: "0.45rem 0.85rem", borderRadius: "0.4rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.88rem", fontWeight: 600 }}
                type="button"
              >
                Cancel
              </button>
              <button
                onClick={handleInvite}
                style={{ padding: "0.45rem 0.85rem", borderRadius: "0.4rem", border: "none", background: "var(--accent)", color: "#fff", cursor: "pointer", font: "inherit", fontWeight: 600, fontSize: "0.88rem" }}
                type="button"
              >
                Send Invitation
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
