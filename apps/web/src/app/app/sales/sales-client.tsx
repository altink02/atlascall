"use client";

import { useState } from "react";
import styles from "./sales.module.css";
import local from "./sales-client.module.css";
import shared from "@/components/module-page.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";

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

const PRODUCTS = [
  { sku: "PLAN-STARTER", name: "Starter Plan", price: 9480, comm: 10, deals: 3, active: true },
  { sku: "PLAN-GROWTH", name: "Growth Plan", price: 23880, comm: 15, deals: 5, active: true },
  { sku: "PLAN-SCALE", name: "Scale Plan", price: 59880, comm: 20, deals: 7, active: true },
  { sku: "ADDON-AI", name: "AI Assistant Add-on", price: 5000, comm: 25, deals: 2, active: true },
];

export function SalesClient({ authMode = "demo" }: { authMode?: AuthMode }) {
  const dict = useDictionary();
  const demo = dict.demo;
  const isLive = authMode === "real";
  const [sales] = useState<Sale[]>(isLive ? [] : DEMO_SALES);
  const [dragSale, setDragSale] = useState<Sale | null>(null);
  const products = isLive ? [] : PRODUCTS;

  const wonSales = sales.filter((s) => s.stage === "won");
  const totalWon = wonSales.reduce((sum, s) => sum + s.amount, 0);
  const pipelineValue = sales.filter((s) => s.stage !== "won" && s.stage !== "lost").reduce((sum, s) => sum + s.amount, 0);
  const openDeals = sales.filter((s) => s.stage !== "won" && s.stage !== "lost");
  const avgDealSize = wonSales.length > 0 ? totalWon / wonSales.length : 0;

  const handleDrop = (stage: SaleStage) => {
    if (!isLive && dragSale) {
      console.log("Moving sale", dragSale.id, "to stage", stage);
    }
    setDragSale(null);
  };

  return (
    <div className={styles.page}>
      {isLive ? (
        <p className={shared.bannerLive}>
          Sales CRM API is not wired yet — live mode shows an empty pipeline (no demo deals).
        </p>
      ) : (
        <p className={shared.bannerDemo}>{dict.common.demoBanner}</p>
      )}
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1>{demo.pageSales}</h1>
          <p>{demo.pageSalesLead}</p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.btn} type="button" disabled={isLive}>
            + New Sale
          </button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} type="button" disabled={isLive}>
            + Add Product
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className={styles.summaryGrid}>
        {[
          { label: "Won Revenue", value: `${(totalWon / 100).toFixed(2)} €`, color: "#22c55e" },
          { label: "Pipeline Value", value: `${(pipelineValue / 100).toFixed(2)} €`, color: "var(--accent)" },
          { label: "Open Deals", value: openDeals.length.toString(), color: "var(--fg)" },
          { label: "Avg Deal Size", value: `${(avgDealSize / 100).toFixed(0)} €`, color: "var(--fg)" },
        ].map(({ label, value, color }) => (
          <div key={label} className={styles.summaryCard}>
            <div className={styles.summaryValue} style={{ color }}>{value}</div>
            <div className={styles.summaryLabel}>{label}</div>
          </div>
        ))}
      </div>

      {/* Kanban Board */}
      <div className={styles.board}>
        {STAGES.map((stage) => {
          const stageSales = sales.filter((s) => s.stage === stage);
          const stageValue = stageSales.reduce((sum, s) => sum + s.amount, 0);
          return (
            <div
              key={stage}
              className={styles.stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(stage)}
              style={{ borderTop: `3px solid ${STAGE_COLORS[stage]}` }}
            >
              <div className={styles.stageHeader}>
                <span className={styles.stageName} style={{ color: STAGE_COLORS[stage] }}>
                  {stage.replace("_", " ")}
                </span>
                <span className={styles.stageCount}>{stageSales.length}</span>
              </div>
              <div className={styles.stageCards}>
                {stageSales.map((sale) => (
                  <div
                    key={sale.id}
                    className={styles.dealCard}
                    draggable={!isLive}
                    onDragStart={() => setDragSale(sale)}
                    onDragEnd={() => setDragSale(null)}
                    style={{ opacity: dragSale?.id === sale.id ? 0.5 : 1 }}
                  >
                    <div className={styles.dealHeader}>
                      <span className={styles.dealName}>{sale.leadName}</span>
                      <span className={styles.dealAmount} style={{ color: STAGE_COLORS[stage] }}>
                        {(sale.amount / 100).toFixed(0)} €
                      </span>
                    </div>
                    <div className={styles.dealMeta}>
                      <div className={styles.dealAgent}>
                        <span className={styles.dealAgentAvatar}>{sale.agentName.charAt(0)}</span>
                        <span>{sale.agentName}</span>
                      </div>
                      <span className={styles.dealProduct}>{sale.product}</span>
                    </div>
                    <div className={styles.dealProbability}>
                      <div className={styles.probBar}>
                        <div
                          className={styles.probFill}
                          style={{ width: `${sale.probability}%`, background: STAGE_COLORS[stage] }}
                        />
                      </div>
                      <span>{sale.probability}%</span>
                    </div>
                  </div>
                ))}
                {stageSales.length === 0 ? (
                  <p className={styles.dealMeta} style={{ opacity: 0.7 }}>
                    {isLive ? "No deals" : "Empty"}
                  </p>
                ) : null}
                {stageSales.length > 0 && (
                  <div className={local.stageTotal} style={{ color: STAGE_COLORS[stage] }}>
                    {(stageValue / 100).toFixed(0)} €
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Products Table */}
      <h2 className={local.sectionTitle}>Products Catalog</h2>
      <div className={local.tableCard}>
        <table className={local.table}>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              <th>Price</th>
              <th>Commission</th>
              <th>Active Deals</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={6}>{isLive ? "No products configured yet." : "—"}</td>
              </tr>
            ) : (
              products.map((p) => (
              <tr key={p.sku}>
                <td className={local.sku}>{p.sku}</td>
                <td className={local.productName}>{p.name}</td>
                <td className={local.price}>{(p.price / 100).toFixed(2)} €</td>
                <td>{p.comm}%</td>
                <td>{p.deals}</td>
                <td>
                  <span className={local.statusBadge} style={{
                    color: p.active ? "#22c55e" : "#ef4444",
                    borderColor: p.active ? "#22c55e40" : "#ef444440",
                    background: p.active ? "#22c55e12" : "#ef444412"
                  }}>
                    {p.active ? "Active" : "Inactive"}
                  </span>
                </td>
              </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
