"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";

type SaleStage = "new" | "contacted" | "qualified" | "interested" | "appointment" | "proposal" | "won" | "lost";

const STAGES: SaleStage[] = ["new", "contacted", "qualified", "interested", "appointment", "proposal", "won", "lost"];

const STAGE_COLORS: Record<SaleStage, string> = {
  new: "#8b5cf6",
  contacted: "#3b82f6",
  qualified: "#06b6d4",
  interested: "#22c55e",
  appointment: "#10b981",
  proposal: "#f59e0b",
  won: "#15803d",
  lost: "#6b7280",
};

type Sale = {
  id: string;
  leadName: string;
  agentName: string;
  product: string;
  amount: number;
  currency: string;
  stage: SaleStage;
  probability: number;
  createdAt: string;
};

const DEMO_SALES: Sale[] = [
  { id: "s1", leadName: "Camille Dupont", agentName: "Marie Agent", product: "Scale Plan", amount: 5988, currency: "EUR", stage: "proposal", probability: 75, createdAt: "2026-08-20" },
  { id: "s2", leadName: "Jonas Berg", agentName: "Marie Agent", product: "Growth Plan", amount: 2388, currency: "EUR", stage: "appointment", probability: 60, createdAt: "2026-08-22" },
  { id: "s3", leadName: "Elena Krasniqi", agentName: "Luc Agent", product: "Scale Plan", amount: 5988, currency: "EUR", stage: "interested", probability: 40, createdAt: "2026-08-23" },
  { id: "s4", leadName: "Marc Petit", agentName: "Marie Agent", product: "Starter Plan", amount: 948, currency: "EUR", stage: "won", probability: 100, createdAt: "2026-08-19" },
  { id: "s5", leadName: "Sara Hoxha", agentName: "Sofia Agent", product: "Scale Plan", amount: 5988, currency: "EUR", stage: "qualified", probability: 30, createdAt: "2026-08-24" },
  { id: "s6", leadName: "Pierre Martin", agentName: "Luc Agent", product: "Growth Plan", amount: 2388, currency: "EUR", stage: "lost", probability: 0, createdAt: "2026-08-15" },
];

export default function SalesPage() {
  const { locale, dict, role } = getAppContext();
  const [sales] = useState<Sale[]>(DEMO_SALES);
  const [dragSale, setDragSale] = useState<Sale | null>(null);

  const wonSales = sales.filter((s) => s.stage === "won");
  const totalWon = wonSales.reduce((sum, s) => sum + s.amount, 0);
  const pipelineValue = sales.filter((s) => s.stage !== "won" && s.stage !== "lost").reduce((sum, s) => sum + s.amount, 0);

  const handleDrop = (stage: SaleStage) => {
    if (dragSale) {
      console.log("Moving sale", dragSale.id, "to stage", stage);
      setDragSale(null);
    }
  };

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/sales">
      <div>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem" }}>Sales Pipeline</h1>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
              CRM pipeline with commission tracking
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button style={{ padding: "0.45rem 0.85rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem", fontWeight: 600 }} type="button">
              + New Sale
            </button>
            <button style={{ padding: "0.45rem 0.85rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem", fontWeight: 600 }} type="button">
              + Add Product
            </button>
          </div>
        </div>

        {/* Summary */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem", marginBottom: "1.5rem" }}>
          {[
            { label: "Won Revenue", value: `${(totalWon / 100).toFixed(2)} €`, color: "#22c55e" },
            { label: "Pipeline Value", value: `${(pipelineValue / 100).toFixed(2)} €`, color: "var(--accent)" },
            { label: "Open Deals", value: sales.filter((s) => s.stage !== "won" && s.stage !== "lost").length.toString(), color: "var(--fg)" },
            { label: "Avg Deal Size", value: `${(totalWon / 100 / Math.max(1, wonSales.length)).toFixed(0)} €`, color: "var(--fg)" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)", textAlign: "center" }}>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color, letterSpacing: "-0.02em" }}>{value}</div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "0.2rem" }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Kanban Board */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: "0.5rem", overflowX: "auto", paddingBottom: "1rem" }}>
          {STAGES.map((stage) => {
            const stageSales = sales.filter((s) => s.stage === stage);
            const stageValue = stageSales.reduce((sum, s) => sum + s.amount, 0);
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(stage)}
                style={{
                  background: "color-mix(in srgb, var(--panel) 60%, transparent)",
                  borderRadius: "0.75rem",
                  padding: "0.5rem",
                  minWidth: 140,
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.35rem",
                  border: `2px solid ${STAGE_COLORS[stage]}22`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                  <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: STAGE_COLORS[stage], letterSpacing: "0.05em" }}>
                    {stage.replace("_", " ")}
                  </span>
                  <span style={{ fontSize: "0.72rem", color: "var(--muted)", fontFamily: "monospace" }}>
                    {stageSales.length}
                  </span>
                </div>
                {stageSales.map((sale) => (
                  <div
                    key={sale.id}
                    draggable
                    onDragStart={() => setDragSale(sale)}
                    onDragEnd={() => setDragSale(null)}
                    style={{
                      background: "var(--panel)",
                      border: "1px solid var(--line)",
                      borderRadius: "0.5rem",
                      padding: "0.6rem 0.65rem",
                      cursor: "grab",
                      fontSize: "0.8rem",
                      opacity: dragSale?.id === sale.id ? 0.5 : 1,
                    }}
                  >
                    <p style={{ margin: "0 0 0.25rem", fontWeight: 600, fontSize: "0.82rem" }}>{sale.leadName}</p>
                    <p style={{ margin: "0 0 0.15rem", fontSize: "0.75rem", color: "var(--muted)" }}>{sale.product}</p>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontWeight: 700, fontSize: "0.88rem", color: STAGE_COLORS[stage] }}>
                        {(sale.amount / 100).toFixed(0)} €
                      </span>
                      <span style={{ fontSize: "0.68rem", color: "var(--muted)" }}>
                        {sale.probability}%
                      </span>
                    </div>
                    <p style={{ margin: "0.2rem 0 0", fontSize: "0.68rem", color: "var(--muted)" }}>{sale.agentName}</p>
                  </div>
                ))}
                {stageSales.length > 0 && (
                  <div style={{ borderTop: "1px solid var(--line)", paddingTop: "0.35rem", marginTop: "0.15rem", fontSize: "0.72rem", fontWeight: 700, color: STAGE_COLORS[stage], textAlign: "right" }}>
                    {(stageValue / 100).toFixed(0)} €
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Products Table */}
        <h2 style={{ margin: "1.5rem 0 0.75rem", fontSize: "1rem" }}>Products Catalog</h2>
        <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 500 }}>
            <thead>
              <tr>
                {["SKU", "Name", "Price", "Commission", "Active Deals", "Status"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { sku: "PLAN-STARTER", name: "Starter Plan", price: 9480, comm: 10, deals: 3, active: true },
                { sku: "PLAN-GROWTH", name: "Growth Plan", price: 23880, comm: 15, deals: 5, active: true },
                { sku: "PLAN-SCALE", name: "Scale Plan", price: 59880, comm: 20, deals: 7, active: true },
                { sku: "ADDON-AI", name: "AI Assistant Add-on", price: 5000, comm: 25, deals: 2, active: true },
              ].map((p, i) => (
                <tr key={p.sku} style={{ borderBottom: i < 3 ? "1px solid var(--line)" : "none" }}>
                  <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.82rem", color: "var(--muted)" }}>{p.sku}</td>
                  <td style={{ padding: "0.7rem 0.85rem", fontWeight: 600, fontSize: "0.9rem" }}>{p.name}</td>
                  <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontWeight: 600 }}>{(p.price / 100).toFixed(2)} €</td>
                  <td style={{ padding: "0.7rem 0.85rem", fontSize: "0.88rem", color: "var(--muted)" }}>{p.comm}%</td>
                  <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{p.deals}</td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 600, color: p.active ? "#22c55e" : "#ef4444", background: p.active ? "#22c55e18" : "#ef444418", padding: "0.15rem 0.5rem", borderRadius: "999px" }}>
                      {p.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
