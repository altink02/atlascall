import { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>{actions}</div> : null}
    </header>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">—</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    running: "badge-success", active: "badge-success", available: "badge-success", healthy: "badge-success",
    published: "badge-success", won: "badge-success", open: "badge-info",
    paused: "badge-warning", acw: "badge-warning", ringing: "badge-warning", invited: "badge-warning", pending: "badge-warning", mock: "badge-warning", draft: "badge-neutral",
    on_call: "badge-info", break: "badge-neutral", offline: "badge-neutral",
    running_state: "badge-success",
  };
  const cls = map[status] ?? map[status.replace(" ", "_")] ?? "badge-neutral";
  return <span className={`badge ${cls}`}>{status.replace(/_/g, " ")}</span>;
}
