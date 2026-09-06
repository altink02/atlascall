"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import type { AuthMode } from "@/auth/session-config";

type Team = {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  maxAgents?: number | null;
  agentMemberCount?: number;
  members?: TeamMember[];
};

type TeamMember = {
  id: string;
  userId: string;
  role: "agent" | "supervisor";
  createdAt?: string;
};

type OrgUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type Props = { authMode: AuthMode; canManage: boolean };

export function TeamsClient({ authMode, canManage }: Props) {
  const isLive = authMode === "real";
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<OrgUser[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [maxAgents, setMaxAgents] = useState("");
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMaxAgents, setEditMaxAgents] = useState("");
  const [memberUserId, setMemberUserId] = useState("");
  const [memberRole, setMemberRole] = useState<TeamMember["role"]>("agent");
  const [loading, setLoading] = useState(isLive);
  const [membersLoading, setMembersLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [memberSaving, setMemberSaving] = useState(false);

  const userLabel = useCallback(
    (userId: string) => {
      const u = users.find((x) => x.id === userId);
      return u ? `${u.name} (${u.email})` : userId;
    },
    [users],
  );

  async function loadUsers() {
    if (!isLive || !canManage) return;
    try {
      const res = await fetch("/api/proxy/users", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const list = (json.data ?? []) as OrgUser[];
      setUsers(list.filter((u) => u.role === "AGENT" || u.role === "SUPERVISOR"));
    } catch {
      /* picker falls back to empty */
    }
  }

  async function load() {
    if (!isLive) {
      setTeams([
        {
          id: "t_demo",
          name: "Outbound A",
          description: "Demo team",
          memberCount: 3,
          members: [
            { id: "tm_demo_1", userId: "u_demo_agent_1", role: "agent" },
            { id: "tm_demo_2", userId: "u_demo_agent_2", role: "agent" },
            { id: "tm_demo_3", userId: "u_demo_supervisor", role: "supervisor" },
          ],
        },
        {
          id: "t_demo2",
          name: "Retention",
          description: "Callbacks & follow-ups",
          memberCount: 2,
          members: [
            { id: "tm_demo_4", userId: "u_demo_agent_3", role: "agent" },
            { id: "tm_demo_5", userId: "u_demo_supervisor_2", role: "supervisor" },
          ],
        },
      ]);
      setUsers([
        { id: "u_demo_agent_1", name: "Marie Agent", email: "marie@demo", role: "AGENT" },
        { id: "u_demo_agent_2", name: "Luc Agent", email: "luc@demo", role: "AGENT" },
        { id: "u_demo_supervisor", name: "Sofia Supervisor", email: "sofia@demo", role: "SUPERVISOR" },
      ]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/proxy/teams", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load teams");
      const json = await res.json();
      setTeams(json.data?.teams ?? []);
      await loadUsers();
    } catch {
      setError("Could not load teams.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive]);

  async function selectTeam(team: Team) {
    setSelectedTeam(team);
    setEditName(team.name);
    setEditDescription(team.description ?? "");
    setEditMaxAgents(team.maxAgents != null ? String(team.maxAgents) : "");
    setError(null);
    if (!isLive) return;

    setMembersLoading(true);
    try {
      const res = await fetch(`/api/proxy/teams/${team.id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not load team members");
      setSelectedTeam(json.data);
      setEditName(json.data.name);
      setEditDescription(json.data.description ?? "");
      setEditMaxAgents(json.data.maxAgents != null ? String(json.data.maxAgents) : "");
      setTeams((prev) => prev.map((item) => (item.id === team.id ? json.data : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load team members.");
    } finally {
      setMembersLoading(false);
    }
  }

  async function saveTeamMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeam || !canManage || !editName.trim()) return;
    setSaving(true);
    setError(null);
    if (!isLive) {
      const updated = {
        ...selectedTeam,
        name: editName.trim(),
        description: editDescription.trim(),
        maxAgents: editMaxAgents.trim() === "" ? null : Number(editMaxAgents),
      };
      setSelectedTeam(updated);
      setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSaving(false);
      return;
    }
    try {
      const res = await fetch(`/api/proxy/teams/${selectedTeam.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || undefined,
          maxAgents: editMaxAgents.trim() === "" ? null : Number(editMaxAgents),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not update team");
      setSelectedTeam(json.data);
      setTeams((prev) => prev.map((t) => (t.id === json.data.id ? json.data : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update team.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTeam() {
    if (!selectedTeam || !canManage) return;
    if (!window.confirm(`Delete team “${selectedTeam.name}”?`)) return;
    setSaving(true);
    setError(null);
    if (isLive) {
      try {
        const res = await fetch(`/api/proxy/teams/${selectedTeam.id}`, { method: "DELETE" });
        if (!res.ok) {
          const json = await res.json();
          throw new Error(json?.error?.message ?? "Could not delete team");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not delete team.");
        setSaving(false);
        return;
      }
    }
    setTeams((prev) => prev.filter((t) => t.id !== selectedTeam.id));
    setSelectedTeam(null);
    setSaving(false);
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    const userId = memberUserId.trim();
    if (!selectedTeam || !userId || !canManage) return;
    setMemberSaving(true);
    setError(null);

    if (!isLive) {
      if (selectedTeam.members?.some((member) => member.userId === userId)) {
        setError("This user is already a member of the team.");
        setMemberSaving(false);
        return;
      }
      const member: TeamMember = {
        id: `tm_${Date.now()}`,
        userId,
        role: memberRole,
      };
      const updated = {
        ...selectedTeam,
        members: [...(selectedTeam.members ?? []), member],
        memberCount: selectedTeam.memberCount + 1,
      };
      setSelectedTeam(updated);
      setTeams((prev) => prev.map((team) => (team.id === updated.id ? updated : team)));
      setMemberUserId("");
      setMemberSaving(false);
      return;
    }

    try {
      const res = await fetch(`/api/proxy/teams/${selectedTeam.id}/members`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, role: memberRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not add team member");
      const updated = {
        ...selectedTeam,
        members: [...(selectedTeam.members ?? []), json.data],
        memberCount: selectedTeam.memberCount + 1,
      };
      setSelectedTeam(updated);
      setTeams((prev) => prev.map((team) => (team.id === updated.id ? updated : team)));
      setMemberUserId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add team member.");
    } finally {
      setMemberSaving(false);
    }
  }

  async function removeMember(userId: string) {
    if (!selectedTeam || !canManage) return;
    setMemberSaving(true);
    setError(null);

    if (isLive) {
      try {
        const res = await fetch(`/api/proxy/teams/${selectedTeam.id}/members/${userId}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const json = await res.json();
          throw new Error(json?.error?.message ?? "Could not remove team member");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not remove team member.");
        setMemberSaving(false);
        return;
      }
    }

    const updated = {
      ...selectedTeam,
      members: (selectedTeam.members ?? []).filter((member) => member.userId !== userId),
      memberCount: Math.max(0, selectedTeam.memberCount - 1),
    };
    setSelectedTeam(updated);
    setTeams((prev) => prev.map((team) => (team.id === updated.id ? updated : team)));
    setMemberSaving(false);
  }

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !canManage) return;
    setSaving(true);
    setError(null);
    if (!isLive) {
      setTeams((prev) => [
        {
          id: `t_${Date.now()}`,
          name: name.trim(),
          description: description.trim(),
          memberCount: 0,
          maxAgents: maxAgents.trim() === "" ? null : Number(maxAgents),
        },
        ...prev,
      ]);
      setName("");
      setDescription("");
      setMaxAgents("");
      setSaving(false);
      return;
    }
    const res = await fetch("/api/proxy/teams", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        description: description.trim() || undefined,
        maxAgents: maxAgents.trim() === "" ? null : Number(maxAgents),
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not create team");
      return;
    }
    setTeams((prev) => [json.data, ...prev]);
    setName("");
    setDescription("");
    setMaxAgents("");
  }

  const availableUsers = users.filter(
    (u) => !selectedTeam?.members?.some((m) => m.userId === u.id),
  );

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow="Organization"
        title="Teams"
        lead="Group agents for live ops, campaigns, and coaching."
      />

      {!isLive ? <p className={shared.bannerDemo}>Demo data — sign in for live teams.</p> : null}
      {error ? <p className={shared.bannerLive}>{error}</p> : null}

      {canManage ? (
        <section className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Create team</span>
          </div>
          <div className={shared.panelBody}>
            <form onSubmit={(e) => void createTeam(e)} style={{ display: "grid", gap: "0.65rem", maxWidth: "28rem" }}>
              <label>
                <span className={shared.heroLead}>Name</span>
                <input
                  className={shared.input}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Outbound A"
                />
              </label>
              <label>
                <span className={shared.heroLead}>Description</span>
                <input
                  className={shared.input}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label>
                <span className={shared.heroLead}>Max agents (blank = no team cap)</span>
                <input
                  className={shared.input}
                  type="number"
                  min={0}
                  value={maxAgents}
                  onChange={(e) => setMaxAgents(e.target.value)}
                  placeholder="e.g. 10"
                />
              </label>
              <button type="submit" className={shared.btnPrimary} disabled={saving || !name.trim()}>
                {saving ? "Saving…" : "Create team"}
              </button>
            </form>
          </div>
        </section>
      ) : null}

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Teams</span>
          <button type="button" className={shared.btnGhost} onClick={() => void load()}>
            Refresh
          </button>
        </div>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading…</p> : null}
          {!loading && teams.length === 0 ? (
            <p className={shared.heroLead}>No teams yet. Create one to get started.</p>
          ) : null}
          {!loading && teams.length > 0 ? (
            <div className={shared.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Agents</th>
                    <th>Members</th>
                  </tr>
                </thead>
                <tbody>
                  {teams.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => void selectTeam(t)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") void selectTeam(t);
                      }}
                      tabIndex={0}
                      aria-selected={selectedTeam?.id === t.id}
                      style={{ cursor: "pointer" }}
                    >
                      <td>{t.name}</td>
                      <td>{t.description || "—"}</td>
                      <td>
                        {t.agentMemberCount ?? 0}
                        {t.maxAgents != null ? ` / ${t.maxAgents}` : " / ∞"}
                      </td>
                      <td>{t.memberCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>

      {selectedTeam ? (
        <section className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{selectedTeam.name}</span>
            <button type="button" className={shared.btnGhost} onClick={() => setSelectedTeam(null)}>
              Close
            </button>
          </div>
          <div className={shared.panelBody}>
            {canManage ? (
              <form
                onSubmit={(e) => void saveTeamMeta(e)}
                style={{ display: "grid", gap: "0.65rem", marginBottom: "1rem", maxWidth: "32rem" }}
              >
                <label>
                  <span className={shared.heroLead}>Name</span>
                  <input
                    className={shared.input}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </label>
                <label>
                  <span className={shared.heroLead}>Description</span>
                  <input
                    className={shared.input}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                  />
                </label>
                <label>
                  <span className={shared.heroLead}>Max agents (blank = no team cap)</span>
                  <input
                    className={shared.input}
                    type="number"
                    min={0}
                    value={editMaxAgents}
                    onChange={(e) => setEditMaxAgents(e.target.value)}
                  />
                </label>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <button type="submit" className={shared.btnPrimary} disabled={saving || !editName.trim()}>
                    {saving ? "Saving…" : "Save team"}
                  </button>
                  <button
                    type="button"
                    className={shared.btnDanger}
                    disabled={saving}
                    onClick={() => void deleteTeam()}
                  >
                    Delete team
                  </button>
                </div>
              </form>
            ) : null}

            {canManage ? (
              <form
                onSubmit={(event) => void addMember(event)}
                style={{ display: "grid", gap: "0.65rem", marginBottom: "1rem", maxWidth: "32rem" }}
              >
                <label>
                  <span className={shared.heroLead}>Member</span>
                  <select
                    className={shared.filterSelect}
                    value={memberUserId}
                    onChange={(event) => setMemberUserId(event.target.value)}
                    required
                  >
                    <option value="">Select agent or supervisor…</option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} · {u.email} · {u.role}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={shared.heroLead}>Team role</span>
                  <select
                    className={shared.filterSelect}
                    value={memberRole}
                    onChange={(event) => setMemberRole(event.target.value as TeamMember["role"])}
                  >
                    <option value="agent">Agent</option>
                    <option value="supervisor">Supervisor</option>
                  </select>
                </label>
                <button
                  type="submit"
                  className={shared.btnPrimary}
                  disabled={memberSaving || !memberUserId.trim()}
                >
                  {memberSaving ? "Saving…" : "Add member"}
                </button>
              </form>
            ) : null}

            {membersLoading ? <p className={shared.heroLead}>Loading members…</p> : null}
            {!membersLoading && (selectedTeam.members?.length ?? 0) === 0 ? (
              <p className={shared.heroLead}>No members assigned to this team.</p>
            ) : null}
            {!membersLoading && (selectedTeam.members?.length ?? 0) > 0 ? (
              <div className={shared.tableScroll}>
                <table>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Role</th>
                      {canManage ? <th>Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTeam.members?.map((member) => (
                      <tr key={member.id}>
                        <td>{userLabel(member.userId)}</td>
                        <td><span className={shared.badgeMuted}>{member.role}</span></td>
                        {canManage ? (
                          <td>
                            <button
                              type="button"
                              className={shared.btnDanger}
                              disabled={memberSaving}
                              onClick={() => void removeMember(member.userId)}
                            >
                              Remove
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        <p className={shared.heroLead}>Select a team to view its members.</p>
      )}
    </div>
  );
}
