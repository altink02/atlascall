import { PageHeader, StatusBadge } from "../components/ui";
import { KPI, AGENTS, CAMPAIGN_HEALTH, CALLBACKS } from "../data/mock";

export function DashboardPage() {
  return (
    <>
      <PageHeader title="Operations overview" description="Daily KPIs, active campaigns, and lead activity for administrators." />
      <div className="kpi-grid">
        {[
          ["Calls today", KPI.calls.toLocaleString(), "+12% vs yesterday"],
          ["Answer rate", `${KPI.answerRate}%`, "Target 22%"],
          ["Talk time", `${KPI.talkMin}m`, "57% of quota"],
          ["Conversions", String(KPI.conversions), "€14,280 pipeline"],
        ].map(([l, v, s]) => (
          <div key={l} className="kpi"><div className="kpi-label">{l}</div><div className="kpi-value">{v}</div><div className="kpi-sub">{s}</div></div>
        ))}
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-header"><span className="card-title">Active campaigns</span><button type="button" className="btn btn-ghost btn-sm">View all</button></div>
          <div className="table-wrap"><table className="table"><thead><tr><th>Campaign</th><th>State</th><th>Answered</th></tr></thead>
            <tbody>{CAMPAIGN_HEALTH.map(c => (
              <tr key={c.name}><td className="cell-strong">{c.name}</td><td><StatusBadge status={c.status === "healthy" ? "running" : "paused"} /></td><td className="mono">{c.answerRate}%</td></tr>
            ))}</tbody></table></div>
        </div>
        <div className="card card-pad">
          <div className="card-title" style={{ marginBottom: 12 }}>Callbacks due today</div>
          <ul className="compact-list">
            {CALLBACKS.due.map(cb => (
              <li key={cb.id}><strong>{cb.lead}</strong> · {cb.when} · {cb.agent}</li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

export function LivePage() {
  const acwAlerts = AGENTS.filter(a => a.status === "acw").length;
  const onCall = AGENTS.filter(a => a.status === "on_call").length;

  return (
    <>
      <PageHeader
        title="Live operations"
        description="Real-time floor control — agent presence, queue health, and campaign alerts."
        actions={<button type="button" className="btn btn-secondary btn-sm">Refresh</button>}
      />

      {acwAlerts > 0 || KPI.queue > 30 ? (
        <div className="ops-alert-strip" role="status">
          {acwAlerts > 0 ? <span className="ops-alert">{acwAlerts} agent(s) in wrap-up over 2 min</span> : null}
          {KPI.queue > 30 ? <span className="ops-alert warn">Queue depth high — {KPI.queue} leads waiting</span> : null}
        </div>
      ) : null}

      <div className="kpi-grid ops-kpi">
        <div className="kpi"><div className="kpi-label">Agents online</div><div className="kpi-value">{KPI.agentsOnline}</div><div className="kpi-sub">{onCall} on call</div></div>
        <div className="kpi"><div className="kpi-label">Queue depth</div><div className="kpi-value">{KPI.queue}</div><div className="kpi-sub">Across active campaigns</div></div>
        <div className="kpi"><div className="kpi-label">Answer rate (live)</div><div className="kpi-value">{KPI.answerRate}%</div></div>
        <div className="kpi"><div className="kpi-label">Callbacks due</div><div className="kpi-value">{CALLBACKS.due.length}</div></div>
      </div>

      <div className="grid-2 live-layout">
        <div>
          <div className="card-header-inline">
            <span className="card-title">Agent floor</span>
            <select className="select select-sm" aria-label="Filter by campaign"><option>All campaigns</option><option>Q4 Outbound FR</option></select>
          </div>
          <div className="wall-grid">
            {AGENTS.map(a => (
              <div key={a.id} className={`wall-tile status-${a.status}`}>
                <div className="wall-tile-head">
                  <span className="wall-name">{a.name}</span>
                  <StatusBadge status={a.status} />
                </div>
                <div className="wall-meta">{a.campaign}</div>
                <div className="wall-detail mono">{a.duration} · {a.lead}</div>
                {(a.status === "on_call" || a.status === "ringing") ? (
                  <div className="wall-actions">
                    <button type="button" className="btn btn-ghost btn-sm">Listen</button>
                    <button type="button" className="btn btn-ghost btn-sm">Coach</button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-header"><span className="card-title">Campaign health</span></div>
            <div className="table-wrap"><table className="table table-compact"><thead><tr><th>Campaign</th><th>Answer %</th><th>Queue</th><th>Alerts</th></tr></thead>
              <tbody>{CAMPAIGN_HEALTH.map(c => (
                <tr key={c.name}><td className="cell-strong">{c.name}</td><td className="mono">{c.answerRate}%</td><td>{c.queue}</td>
                  <td>{c.acwAlerts > 0 ? <span className="badge badge-warning">{c.acwAlerts} ACW</span> : "—"}</td></tr>
              ))}</tbody></table></div>
          </div>
          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>Callbacks due now</div>
            <ul className="compact-list">
              {CALLBACKS.due.map(cb => (
                <li key={cb.id} className="callback-row">
                  <div><strong>{cb.lead}</strong><div className="wall-meta">{cb.when} · {cb.agent}</div></div>
                  <button type="button" className="btn btn-primary btn-sm">Assign</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}

export function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" description="Each report answers one operational question — open only what you need." />
      <div className="grid-3">
        {[
          { id: "rp1", name: "Agent performance", desc: "Calls, talk time, conversions per agent" },
          { id: "rp2", name: "Campaign performance", desc: "Answer rate, cost, lead progress by campaign" },
          { id: "rp3", name: "Call outcomes", desc: "Disposition distribution and trends" },
          { id: "rp4", name: "Lead funnel", desc: "Stage conversion through pipeline" },
          { id: "rp5", name: "Callbacks", desc: "Scheduled, completed, missed rates" },
          { id: "rp6", name: "Revenue", desc: "Sales and commission summary" },
        ].map(r => (
          <div key={r.id} className="card card-pad report-card">
            <div style={{ fontWeight: 600, marginBottom: 6 }}>{r.name}</div>
            <p style={{ fontSize: "0.8125rem", color: "var(--ds-text-muted)", marginBottom: 14 }}>{r.desc}</p>
            <button type="button" className="btn btn-secondary btn-sm">Open report</button>
          </div>
        ))}
      </div>
    </>
  );
}

export function NotificationsPage() {
  return (
    <>
      <PageHeader title="Alerts & notifications" description="Callbacks, imports, compliance blocks, and system messages." />
      <div className="card">
        {[
          { id: "n1", title: "Callback due in 5 min", body: "Pierre Lefevre — Q4 Outbound FR", time: "5m", unread: true },
          { id: "n2", title: "Import completed", body: "842 leads imported, 12 duplicates skipped", time: "1h", unread: true },
          { id: "n3", title: "Compliance block", body: "3 leads blocked by suppression list", time: "2h", unread: false },
        ].map((n) => (
          <div key={n.id} className={`notif-row${n.unread ? " unread" : ""}`}>
            <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>{n.title}</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--ds-text-muted)", marginTop: 4 }}>{n.body}</div>
            <div style={{ fontSize: "0.72rem", color: "var(--ds-text-faint)", marginTop: 4 }}>{n.time}</div>
          </div>
        ))}
      </div>
    </>
  );
}
