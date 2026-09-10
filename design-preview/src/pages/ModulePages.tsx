import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { PageHeader, StatusBadge, EmptyState } from "../components/ui";
import type { ShellContext } from "../layouts/AppShell";
import { t } from "../i18n/index";
import {
  AGENTS, CALLBACKS, CAMPAIGNS, INTEGRATIONS, LEADS, NUMBERS, PENDING_REGS,
  QUEUE, RECORDINGS, SALES, SCRIPTS, SCRIPT_BODY, STATUS_CHECKS, TENANTS,
  TICKETS, USERS, NOTIFICATIONS, LEAD_TIMELINE, DISPOSITIONS,
  PLATFORM_AUDIT, CAMPAIGN_HEALTH,
} from "../data/mock";

type AgentPhase = "ready" | "connected" | "wrapup";

/* ─── AGENT ─── */
export function AgentPage() {
  const { locale } = useOutletContext<ShellContext>();
  const [phase, setPhase] = useState<AgentPhase>("connected");
  const [selectedDispo, setSelectedDispo] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [timer, setTimer] = useState(272);

  useEffect(() => {
    if (phase !== "connected") return;
    const id = window.setInterval(() => setTimer((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      const d = DISPOSITIONS.find((x) => x.hotkey === e.key);
      if (d && phase === "wrapup") { e.preventDefault(); setSelectedDispo(d.key); }
      if (e.key === "Enter" && phase === "wrapup" && selectedDispo) { e.preventDefault(); handleSaveNext(); }
      if (e.key === "n" && phase === "ready") { e.preventDefault(); setPhase("connected"); setTimer(0); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, selectedDispo]);

  const fmt = `${String(Math.floor(timer / 60)).padStart(2, "0")}:${String(timer % 60).padStart(2, "0")}`;

  const handleHangup = () => { setPhase("wrapup"); setSelectedDispo(null); };
  const handleSaveNext = () => { setPhase("ready"); setSelectedDispo(null); setNotes(""); setTimer(0); };

  return (
    <>
      <PageHeader
        title={t(locale, "agent.title")}
        description={t(locale, "agent.desc")}
      />

      <div className="presence-bar" role="status" aria-live="polite">
        {(["ready", "connected", "wrapup"] as const).map((p, i) => (
          <div key={p} className={`presence-step${phase === p ? " active" : ""}${(["ready", "connected", "wrapup"].indexOf(phase) > i ? " done" : "")}`}>
            <span className="presence-dot" />
            {t(locale, `agent.phase.${p}`)}
          </div>
        ))}
        <div className="presence-actions">
          <button type="button" className="btn btn-ghost btn-sm">{t(locale, "agent.break")}</button>
          <span className="chip"><span className="dot" /> Q4 Outbound FR</span>
        </div>
      </div>

      <div className={`call-bar sticky${phase === "connected" ? " live" : ""}`}>
        {phase === "ready" ? (
          <>
            <span className="state-pill state-ready">{t(locale, "agent.ready")}</span>
            <span className="call-bar-meta">{t(locale, "agent.nextLead")}: Jean Martin</span>
            <button type="button" className="btn btn-primary" onClick={() => { setPhase("connected"); setTimer(0); }}>
              {t(locale, "agent.dial")} <kbd className="inline-kbd">N</kbd>
            </button>
          </>
        ) : phase === "connected" ? (
          <>
            <span className="state-pill state-connected">{t(locale, "agent.onCall")}</span>
            <span className="call-bar-meta">Jean Martin · LogisPlus SAS</span>
            <span className="call-timer" aria-label="Call duration">{fmt}</span>
            <div className="call-btns">
              <button type="button" className="icon-btn" aria-label="Mute">M</button>
              <button type="button" className="icon-btn" aria-label="Hold">H</button>
              <button type="button" className="icon-btn" aria-label="Transfer">T</button>
              <button type="button" className="icon-btn danger" aria-label="End call" onClick={handleHangup}>✕</button>
            </div>
          </>
        ) : (
          <>
            <span className="state-pill state-wrapup">{t(locale, "agent.wrapup")}</span>
            <span className="call-bar-meta">{t(locale, "agent.wrapupHint")}</span>
            <span className="wrapup-timer mono">00:38</span>
          </>
        )}
      </div>

      <div className="agent-grid-v3">
        <div className="agent-main">
          <div className="card card-pad lead-card">
            <div className="lead-head">
              <div>
                <div className="lead-name">Jean Martin</div>
                <div className="lead-sub">LogisPlus SAS · Procurement Director</div>
              </div>
              <StatusBadge status="active" />
            </div>
            <dl className="lead-facts">
              <div><dt>{t(locale, "agent.phone")}</dt><dd className="mono">+33 6 12 34 56 78</dd></div>
              <div><dt>{t(locale, "agent.attempts")}</dt><dd>0 / 3</dd></div>
              <div><dt>{t(locale, "agent.consent")}</dt><dd>{t(locale, "agent.consentOk")}</dd></div>
              <div><dt>{t(locale, "agent.lastContact")}</dt><dd>{t(locale, "agent.never")}</dd></div>
            </dl>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>{t(locale, "agent.notes")}</div>
            <textarea className="textarea" placeholder={t(locale, "agent.notesPlaceholder")} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label={t(locale, "agent.notes")} />
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">{t(locale, "agent.timeline")}</span></div>
            <ul className="timeline">
              {LEAD_TIMELINE.map((ev) => (
                <li key={ev.id} className={`timeline-item type-${ev.type}`}>
                  <div className="timeline-label">{ev.label}</div>
                  <div className="timeline-meta">{ev.when} · {ev.meta}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card script-panel">
          <div className="card-header">
            <span className="card-title">Scripta · Q4 Opening FR</span>
            <span className="chip">v2.1</span>
          </div>
          <div className="script-body">{SCRIPT_BODY}</div>
        </div>

        <div className="agent-side">
          <div className={`card card-pad dispo-panel${phase !== "wrapup" ? " disabled" : ""}`}>
            <div className="card-title" style={{ marginBottom: 4 }}>{t(locale, "agent.disposition")}</div>
            <p className="form-hint" style={{ marginBottom: 12 }}>{t(locale, "agent.dispoHint")}</p>
            <div className="dispo-grid" role="group" aria-label={t(locale, "agent.disposition")}>
              {DISPOSITIONS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  className={`dispo-btn variant-${d.variant}${selectedDispo === d.key ? " selected" : ""}`}
                  disabled={phase !== "wrapup"}
                  onClick={() => setSelectedDispo(d.key)}
                  aria-pressed={selectedDispo === d.key}
                >
                  <span>{d.label}</span>
                  <kbd>{d.hotkey}</kbd>
                </button>
              ))}
            </div>
            {selectedDispo === "callback" ? (
              <div className="callback-quick">
                <label className="form-row"><span className="form-label">{t(locale, "agent.callbackWhen")}</span>
                  <input type="datetime-local" className="input" defaultValue="2026-08-31T14:00" />
                </label>
              </div>
            ) : null}
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={phase !== "wrapup" || !selectedDispo}
              onClick={handleSaveNext}
            >
              {t(locale, "agent.saveNext")} <kbd className="inline-kbd">↵</kbd>
            </button>
          </div>
          <div className="shortcuts-card card card-pad">
            <div className="card-title" style={{ marginBottom: 8 }}>{t(locale, "agent.shortcuts")}</div>
            <ul className="shortcut-list">
              <li><kbd>1</kbd>–<kbd>5</kbd> {t(locale, "agent.shortcutDispo")}</li>
              <li><kbd>↵</kbd> {t(locale, "agent.shortcutSave")}</li>
              <li><kbd>N</kbd> {t(locale, "agent.shortcutDial")}</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}

/* ─── AUTODIALER ─── */
export function AutodialerPage() {
  const states = ["Ready", "Dialing", "Ringing", "Connected", "Wrap-up"];
  return (
    <>
      <PageHeader title="Autodialer" description="Queue-driven outbound calling with clear state machine." />
      <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
        {states.map((s, i) => (
          <span key={s} className={`badge ${i === 3 ? "badge-success" : "badge-neutral"}`}>{s}</span>
        ))}
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-header"><span className="card-title">Queue · Q4 Outbound FR</span>
            <div className="tabs"><button type="button" className="tab active">Progressive</button><button type="button" className="tab">Preview</button><button type="button" className="tab">Manual</button></div>
          </div>
          <div className="table-wrap"><table className="table"><thead><tr><th>Lead</th><th>Phone</th><th>Priority</th></tr></thead>
            <tbody>{QUEUE.map(q => (
              <tr key={q.phone}><td className="cell-strong">{q.name}</td><td className="mono">{q.phone}</td><td>{q.priority}</td></tr>
            ))}</tbody></table></div>
          <div style={{ padding: 14 }}><button type="button" className="btn btn-primary">Start queue</button></div>
        </div>
        <div className="card card-pad">
          <div className="kpi-label">Active call</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 600, margin: "8px 0" }}>Jean Martin</div>
          <div className="mono" style={{ marginBottom: 16 }}>+33 6 12 34 56 78</div>
          <StatusBadge status="on_call" />
          <div className="call-timer" style={{ margin: "16px 0" }}>04:32</div>
          <button type="button" className="btn btn-danger">End call & disposition</button>
        </div>
      </div>
    </>
  );
}

/* ─── CALLBACKS ─── */
export function CallbacksPage() {
  const tabs = [
    { key: "due", label: "Due now", items: CALLBACKS.due },
    { key: "up", label: "Upcoming", items: CALLBACKS.upcoming },
    { key: "miss", label: "Missed", items: CALLBACKS.missed },
    { key: "done", label: "Completed", items: CALLBACKS.completed },
  ];
  return (
    <>
      <PageHeader title="Callbacks" description="Follow-up calls organized by urgency." actions={<button type="button" className="btn btn-primary">Schedule callback</button>} />
      {tabs.map(tab => (
        <div key={tab.key} className="card" style={{ marginBottom: 14 }}>
          <div className="card-header"><span className="card-title">{tab.label} ({tab.items.length})</span></div>
          {tab.items.length === 0 ? <EmptyState title="No callbacks" description="Nothing in this category." /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Lead</th><th>When</th><th>Agent</th><th></th></tr></thead>
              <tbody>{tab.items.map(c => (
                <tr key={c.id}><td><div className="cell-strong">{c.lead}</div><div className="mono">{c.phone}</div></td><td>{c.when}</td><td>{c.agent}</td>
                  <td><button type="button" className="btn btn-primary btn-sm">Call now</button></td></tr>
              ))}</tbody></table></div>
          )}
        </div>
      ))}
    </>
  );
}

/* ─── LEADS ─── */
export function LeadsPage() {
  return (
    <>
      <PageHeader title="Leads" description="CRM-style prospect management with search, filters, and bulk actions." actions={
        <><button type="button" className="btn btn-secondary">Export</button><button type="button" className="btn btn-secondary">Import CSV</button><button type="button" className="btn btn-primary">Add lead</button></>
      } />
      <div className="toolbar">
        <input className="input" style={{ maxWidth: 280 }} placeholder="Search name, company, phone…" />
        <select className="select" style={{ width: 160 }}><option>All statuses</option><option>New</option><option>Contacted</option></select>
      </div>
      <div className="table-wrap card"><table className="table"><thead><tr>
        <th>Name</th><th>Company</th><th>Phone</th><th>Status</th><th>Owner</th><th>Campaign</th><th>Attempts</th><th>Next callback</th>
      </tr></thead><tbody>{LEADS.map(l => (
        <tr key={l.id}><td className="cell-strong">{l.name}</td><td>{l.company}</td><td className="mono">{l.phone}</td>
          <td><StatusBadge status={l.status} /></td><td>{l.owner}</td><td>{l.campaign}</td><td className="mono">{l.attempts}</td><td>{l.nextCb}</td></tr>
      ))}</tbody></table></div>
    </>
  );
}

export function LeadsImportPage() {
  const steps = ["Upload", "Preview", "Map", "Validate", "Confirm", "Results"];
  return (
    <>
      <PageHeader title="Import leads" description="Bulk CSV import workflow with honest validation." />
      <div className="stepper">{steps.map((s, i) => (
        <div key={s} className={`step${i <= 2 ? " done" : i === 3 ? " active" : ""}`}>{s}</div>
      ))}</div>
      <div className="card card-pad">
        <div className="grid-3" style={{ marginBottom: 20 }}>
          {[["842", "Valid rows"], ["12", "Duplicates"], ["3", "Errors"]].map(([v, l]) => (
            <div key={l} className="kpi"><div className="kpi-label">{l}</div><div className="kpi-value">{v}</div></div>
          ))}
        </div>
        <div className="modal-foot" style={{ border: "none", padding: 0 }}>
          <button type="button" className="btn btn-secondary">Back</button>
          <button type="button" className="btn btn-primary">Start import</button>
        </div>
      </div>
    </>
  );
}

/* ─── CAMPAIGNS ─── */
export function CampaignsPage() {
  return (
    <>
      <PageHeader title="Campaigns" description="Outbound workflows with visible purpose, status, and performance." actions={<button type="button" className="btn btn-primary">New campaign</button>} />
      <div className="table-wrap card"><table className="table"><thead><tr>
        <th>Campaign</th><th>Mode</th><th>State</th><th>Leads</th><th>Agents</th><th>Script</th><th>Number</th><th>Conv %</th><th></th>
      </tr></thead><tbody>{CAMPAIGNS.map(c => (
        <tr key={c.id}><td className="cell-strong">{c.name}</td><td>{c.mode}</td><td><StatusBadge status={c.state} /></td>
          <td className="mono">{c.leads.toLocaleString()}</td><td>{c.agents}</td><td>{c.script}</td><td className="mono">{c.number}</td><td>{c.conv}%</td>
          <td><button type="button" className="btn btn-ghost btn-sm">{c.state === "running" ? "Pause" : "Manage"}</button></td></tr>
      ))}</tbody></table></div>
    </>
  );
}

/* ─── SCRIPTS ─── */
export function ScriptsPage() {
  return (
    <>
      <PageHeader title="Scripta" description="Call scripts published to agent workspace." actions={<button type="button" className="btn btn-primary">New script</button>} />
      <div className="grid-2">
        <div className="card"><div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th>Category</th><th>Status</th></tr></thead>
          <tbody>{SCRIPTS.map(s => (
            <tr key={s.id}><td className="cell-strong">{s.name}</td><td>{s.category}</td><td><StatusBadge status={s.status} /></td></tr>
          ))}</tbody></table></div></div>
        <div className="card card-pad"><div className="card-title" style={{ marginBottom: 10 }}>Editor preview</div>
          <textarea className="textarea" rows={12} defaultValue={SCRIPT_BODY} /></div>
      </div>
    </>
  );
}

/* ─── SALES ─── */
export function SalesPage() {
  return (
    <>
      <PageHeader title="Sales pipeline" description="Opportunities linked to leads and agents." />
      <div className="tabs" style={{ marginBottom: 16 }}><button type="button" className="tab active">Table</button><button type="button" className="tab">Pipeline</button></div>
      <div className="table-wrap card"><table className="table"><thead><tr><th>Lead</th><th>Company</th><th>Stage</th><th>Value</th><th>Agent</th><th>Updated</th></tr></thead>
        <tbody>{SALES.map(s => (
          <tr key={s.id}><td className="cell-strong">{s.lead}</td><td>{s.company}</td><td><StatusBadge status={s.stage === "Won" ? "won" : "open"} /></td><td className="mono">{s.value}</td><td>{s.agent}</td><td>{s.updated}</td></tr>
        ))}</tbody></table></div>
    </>
  );
}

/* ─── RECORDINGS ─── */
export function RecordingsPage() {
  return (
    <>
      <PageHeader title="Recordings" description="Search, filter, and review call recordings." />
      <div className="toolbar"><input className="input" style={{ maxWidth: 240 }} placeholder="Filter by agent, campaign…" /></div>
      <div className="table-wrap card"><table className="table"><thead><tr><th>Agent</th><th>Lead</th><th>Campaign</th><th>Date</th><th>Duration</th><th>Disposition</th><th></th></tr></thead>
        <tbody>{RECORDINGS.map(r => (
          <tr key={r.id}><td>{r.agent}</td><td className="cell-strong">{r.lead}</td><td>{r.campaign}</td><td>{r.date}</td><td className="mono">{r.duration}</td><td>{r.disposition}</td>
            <td><button type="button" className="btn btn-secondary btn-sm">Play</button></td></tr>
        ))}</tbody></table></div>
    </>
  );
}

/* ─── USERS ─── */
export function UsersPage() {
  return (
    <>
      <PageHeader title="Team members" description="Invite users, assign roles, manage access." actions={<button type="button" className="btn btn-primary">Invite user</button>} />
      <div className="table-wrap card"><table className="table"><thead><tr><th>Member</th><th>Role</th><th>Status</th><th></th></tr></thead>
        <tbody>{USERS.map(u => (
          <tr key={u.id}><td><div className="cell-strong">{u.name}</div><div style={{ fontSize: "0.75rem" }}>{u.email}</div></td><td>{u.role}</td><td><StatusBadge status={u.status} /></td>
            <td><button type="button" className="btn btn-ghost btn-sm">Edit</button></td></tr>
        ))}</tbody></table></div>
    </>
  );
}

/* ─── NUMBERS ─── */
export function NumbersPage() {
  return (
    <>
      <PageHeader title="Phone numbers" description="DID catalog, assignment, and provider status." actions={<button type="button" className="btn btn-primary">Order number</button>} />
      <div className="table-wrap card"><table className="table"><thead><tr><th>Number</th><th>Label</th><th>Provider</th><th>Status</th><th>Campaign</th></tr></thead>
        <tbody>{NUMBERS.map(n => (
          <tr key={n.number}><td className="mono cell-strong">{n.number}</td><td>{n.label}</td><td>{n.provider}</td><td><StatusBadge status={n.status} /></td><td>{n.campaign}</td></tr>
        ))}</tbody></table></div>
    </>
  );
}

/* ─── BILLING ─── */
export function BillingPage() {
  return (
    <>
      <PageHeader title="Subscription" description="Plan, usage, and checkout." />
      <div className="grid-3">
        {[{ n: "Starter", p: "89" }, { n: "Growth", p: "189", cur: true }, { n: "Scale", p: "449" }].map(pl => (
          <div key={pl.n} className="card card-pad" style={{ borderColor: pl.cur ? "rgba(79,124,255,0.35)" : undefined }}>
            <div className="kpi-label">{pl.n}{pl.cur ? " · Current" : ""}</div>
            <div className="kpi-value">{pl.p}€<span style={{ fontSize: "0.85rem", color: "var(--ds-text-muted)" }}>/mo</span></div>
            <button type="button" className="btn btn-secondary" style={{ marginTop: 14, width: "100%" }}>Preview checkout</button>
          </div>
        ))}
      </div>
    </>
  );
}

/* ─── COMPLIANCE ─── */
export function CompliancePage() {
  return (
    <>
      <PageHeader title="Compliance" description="Suppression, consent, and France-first dialing rules." />
      <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="kpi"><div className="kpi-label">Suppression entries</div><div className="kpi-value">1,284</div></div>
        <div className="kpi"><div className="kpi-label">Consent coverage</div><div className="kpi-value">94%</div></div>
        <div className="kpi"><div className="kpi-label">Blocks today</div><div className="kpi-value">12</div></div>
      </div>
      <div className="card"><div className="card-header"><span className="card-title">Suppression list</span><button type="button" className="btn btn-primary btn-sm">Add number</button></div>
        <div className="table-wrap"><table className="table"><thead><tr><th>Phone</th><th>Reason</th><th>Added</th></tr></thead>
          <tbody><tr><td className="mono">+33 6 00 00 00 01</td><td>User requested</td><td>2026-08-28</td></tr></tbody></table></div></div>
    </>
  );
}

/* ─── SUPPORT ─── */
export function SupportPage() {
  return (
    <>
      <PageHeader title="Support" description="Tenant messages to AtlasCall platform admin (matches current product model)." actions={<button type="button" className="btn btn-primary">New ticket</button>} />
      <div className="card">{TICKETS.map(t => (
        <div key={t.id} className="approval-card">
          <div><div style={{ fontWeight: 600 }}>{t.subject}</div><div style={{ fontSize: "0.8125rem", color: "var(--ds-text-muted)" }}>{t.messages} messages · {t.updated}</div></div>
          <StatusBadge status={t.status === "open" ? "open" : "answered"} />
        </div>
      ))}</div>
    </>
  );
}

/* ─── SETTINGS / PROFILE / INTEGRATIONS / STATUS ─── */
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Organization preferences and advanced configuration." />
      <div className="card card-pad">
        <div className="form-row"><label>Organization name</label><input className="input" defaultValue="Demo Call Center Paris" /></div>
        <div className="form-row"><label>Default timezone</label><select className="select"><option>Europe/Paris</option></select></div>
        <div className="form-row"><label>Default language</label><select className="select"><option>English</option><option>Français</option><option>Shqip</option></select></div>
        <button type="button" className="btn btn-primary">Save changes</button>
      </div>
    </>
  );
}

export function ProfilePage() {
  return (
    <>
      <PageHeader title="My profile" description="Account settings and password." />
      <div className="card card-pad">
        <div className="form-row"><label>Full name</label><input className="input" defaultValue="Marie Dupont" /></div>
        <div className="form-row"><label>Email</label><input className="input" defaultValue="marie@demo-paris.fr" /></div>
        <div className="form-row"><label>New password</label><input className="input" type="password" placeholder="••••••••" /></div>
        <button type="button" className="btn btn-primary">Update profile</button>
      </div>
    </>
  );
}

export function IntegrationsPage() {
  return (
    <>
      <PageHeader title="Integrations" description="Paste API keys when ready — telephony, billing, email." />
      <div className="grid-2">{INTEGRATIONS.map(i => (
        <div key={i.name} className="card card-pad">
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span style={{ fontWeight: 600 }}>{i.name}</span><StatusBadge status={i.status === "configured" ? "active" : "pending"} /></div>
          <div style={{ fontSize: "0.75rem", color: "var(--ds-text-muted)" }}>{i.category}</div>
          <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>Configure</button>
        </div>
      ))}</div>
    </>
  );
}

export function StatusPage() {
  return (
    <>
      <PageHeader title="System status" description="Dependency health — accurate, not fake green checks." />
      <div className="card">{STATUS_CHECKS.map(c => (
        <div key={c.name} className="approval-card">
          <div><div style={{ fontWeight: 600 }}>{c.name}</div><div style={{ fontSize: "0.8125rem", color: "var(--ds-text-muted)" }}>{c.detail}</div></div>
          <StatusBadge status={c.status} />
        </div>
      ))}</div>
    </>
  );
}

/* ─── PLATFORM ─── */
export function PlatformPage() {
  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "approvals", label: "Approvals" },
    { id: "clients", label: "Clients" },
    { id: "billing", label: "Billing" },
    { id: "audit", label: "Audit log" },
    { id: "health", label: "System health" },
  ];
  const [tab, setTab] = useState("overview");

  return (
    <>
      <PageHeader
        title="Platform console"
        description="Cross-tenant control plane — approvals, clients, billing, audit, and system health."
        actions={<button type="button" className="btn btn-secondary btn-sm">Export audit</button>}
      />
      <div className="platform-alert">
        <strong>Prototype only.</strong> Impersonation and suspension actions require product policy approval before implementation.
      </div>
      <div className="tabs platform-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tab${tab === t.id ? " active" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {(tab === "overview" || tab === "approvals") ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><span className="card-title">Pending registrations ({PENDING_REGS.length})</span></div>
          {PENDING_REGS.map(r => (
            <div key={r.contact} className="approval-card">
              <div><div style={{ fontWeight: 600 }}>{r.org}</div><div className="approval-meta">{r.contact} · Plan: {r.plan} · {r.date}</div></div>
              <div className="approval-actions">
                <button type="button" className="btn btn-ghost btn-sm">Reject</button>
                <button type="button" className="btn btn-primary btn-sm">Approve & provision</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {(tab === "overview" || tab === "clients") ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <span className="card-title">Active clients</span>
            <button type="button" className="btn btn-secondary btn-sm">Create tenant</button>
          </div>
          <div className="table-wrap"><table className="table"><thead><tr><th>Organization</th><th>Plan</th><th>Agents</th><th>MRR</th><th>Status</th><th></th></tr></thead>
            <tbody>{TENANTS.map(t => (
              <tr key={t.name}><td className="cell-strong">{t.name}</td><td>{t.plan}</td><td>{t.agents}</td><td className="mono">{t.mrr}</td><td><StatusBadge status={t.status} /></td>
                <td><button type="button" className="btn btn-ghost btn-sm">Manage</button></td></tr>
            ))}</tbody></table></div>
        </div>
      ) : null}

      {tab === "billing" ? (
        <div className="kpi-grid">
          <div className="kpi"><div className="kpi-label">MRR</div><div className="kpi-value">€3,379</div></div>
          <div className="kpi"><div className="kpi-label">Active tenants</div><div className="kpi-value">3</div></div>
          <div className="kpi"><div className="kpi-label">Trialing</div><div className="kpi-value">1</div></div>
          <div className="kpi"><div className="kpi-label">Past due</div><div className="kpi-value">0</div></div>
        </div>
      ) : null}

      {(tab === "overview" || tab === "audit") ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><span className="card-title">Recent audit events</span></div>
          <div className="table-wrap"><table className="table"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th></tr></thead>
            <tbody>{PLATFORM_AUDIT.map(a => (
              <tr key={a.id}><td className="mono">{a.when}</td><td>{a.actor}</td><td>{a.action}</td><td className="cell-strong">{a.target}</td></tr>
            ))}</tbody></table></div>
        </div>
      ) : null}

      {(tab === "overview" || tab === "health") ? (
        <div className="card">
          <div className="card-header"><span className="card-title">Platform dependencies</span></div>
          {STATUS_CHECKS.map(c => (
            <div key={c.name} className="approval-card">
              <div><div style={{ fontWeight: 600 }}>{c.name}</div><div className="approval-meta">{c.detail}</div></div>
              <StatusBadge status={c.status} />
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}

export function NotificationsFullPage() {
  return (
    <>
      <PageHeader title="Notifications" description="Full notification history." />
      <div className="card">{NOTIFICATIONS.map(n => (
        <div key={n.id} style={{ padding: "14px 18px", borderBottom: "1px solid var(--ds-border)" }}>
          <div style={{ fontWeight: 600 }}>{n.title}</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--ds-text-muted)" }}>{n.body}</div>
        </div>
      ))}</div>
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="empty" style={{ minHeight: 400 }}>
      <h3>Page not found</h3>
      <p>The route does not exist in this prototype.</p>
      <a href="/" className="btn btn-primary">Back to dashboard</a>
    </div>
  );
}

export function ErrorPage() {
  return (
    <div className="empty" style={{ minHeight: 400 }}>
      <h3>Something went wrong</h3>
      <p>Server error state — design preview only.</p>
      <button type="button" className="btn btn-secondary">Retry</button>
    </div>
  );
}

export function LoadingDemoPage() {
  return (
    <>
      <PageHeader title="Loading state demo" description="Skeleton placeholders for tables." />
      <div className="card card-pad">{[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ marginBottom: 10, height: 20, width: `${100 - i * 10}%` }} />)}</div>
    </>
  );
}
