"use client";

import { useEffect, useState } from "react";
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
  leadId?: string;
  leadName: string;
  agentName: string;
  product: string;
  productId?: string | null;
  amount: number;
  currency: string;
  stage: SaleStage;
  probability: number;
  createdAt: string;
};

type Product = {
  id?: string;
  sku: string;
  name: string;
  priceCents?: number;
  price?: number;
  commissionPct?: number;
  comm?: number;
  deals: number;
  active: boolean;
};

type LeadOption = { id: string; firstName: string; lastName: string };

const DEMO_SALES: Sale[] = [
  { id: "s1", leadName: "Camille Dupont", agentName: "Marie Agent", product: "Scale Plan", amount: 5988, currency: "EUR", stage: "proposal", probability: 75, createdAt: "2026-08-20" },
  { id: "s2", leadName: "Jonas Berg", agentName: "Marie Agent", product: "Growth Plan", amount: 2388, currency: "EUR", stage: "appointment", probability: 60, createdAt: "2026-08-22" },
  { id: "s3", leadName: "Elena Krasniqi", agentName: "Luc Agent", product: "Scale Plan", amount: 5988, currency: "EUR", stage: "interested", probability: 40, createdAt: "2026-08-23" },
  { id: "s4", leadName: "Marc Petit", agentName: "Marie Agent", product: "Starter Plan", amount: 948, currency: "EUR", stage: "won", probability: 100, createdAt: "2026-08-19" },
  { id: "s5", leadName: "Sara Hoxha", agentName: "Sofia Agent", product: "Scale Plan", amount: 5988, currency: "EUR", stage: "qualified", probability: 30, createdAt: "2026-08-24" },
  { id: "s6", leadName: "Pierre Martin", agentName: "Luc Agent", product: "Growth Plan", amount: 2388, currency: "EUR", stage: "lost", probability: 0, createdAt: "2026-08-15" },
];

const DEMO_PRODUCTS: Product[] = [
  { sku: "PLAN-STARTER", name: "Starter Plan", price: 9480, comm: 10, deals: 3, active: true },
  { sku: "PLAN-GROWTH", name: "Growth Plan", price: 23880, comm: 15, deals: 5, active: true },
  { sku: "PLAN-SCALE", name: "Scale Plan", price: 59880, comm: 20, deals: 7, active: true },
  { sku: "ADDON-AI", name: "AI Assistant Add-on", price: 5000, comm: 25, deals: 2, active: true },
];

export function SalesClient({ authMode = "demo" }: { authMode?: AuthMode }) {
  const dict = useDictionary();
  const demo = dict.demo;
  const isLive = authMode === "real";
  const [sales, setSales] = useState<Sale[]>(isLive ? [] : DEMO_SALES);
  const [products, setProducts] = useState<Product[]>(isLive ? [] : DEMO_PRODUCTS);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [dragSale, setDragSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showSale, setShowSale] = useState(false);
  const [showProduct, setShowProduct] = useState(false);
  const [saleLeadId, setSaleLeadId] = useState("");
  const [saleProductId, setSaleProductId] = useState("");
  const [saleAmount, setSaleAmount] = useState("");
  const [productSku, setProductSku] = useState("");
  const [productName, setProductName] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productComm, setProductComm] = useState("10");
  const [saving, setSaving] = useState(false);

  async function loadLive() {
    setLoading(true);
    setError(null);
    try {
      const [salesRes, productsRes, leadsRes] = await Promise.all([
        fetch("/api/proxy/sales", { cache: "no-store" }),
        fetch("/api/proxy/sales/products", { cache: "no-store" }),
        fetch("/api/proxy/leads?limit=200", { cache: "no-store" }),
      ]);
      if (!salesRes.ok) {
        const j = await salesRes.json().catch(() => ({}));
        throw new Error(j?.error?.message ?? j?.message ?? "Failed to load sales (enable sales_crm flag?)");
      }
      const salesJson = await salesRes.json();
      setSales((salesJson.data ?? []) as Sale[]);
      if (productsRes.ok) {
        const pj = await productsRes.json();
        setProducts(
          ((pj.data ?? []) as Array<Record<string, unknown>>).map((p) => ({
            id: String(p.id),
            sku: String(p.sku),
            name: String(p.name),
            priceCents: Number(p.priceCents ?? 0),
            commissionPct: Number(p.commissionPct ?? 0),
            deals: Number(p.deals ?? 0),
            active: Boolean(p.active),
          })),
        );
      }
      if (leadsRes.ok) {
        const lj = await leadsRes.json();
        const list = (lj.data?.leads ?? []) as LeadOption[];
        setLeads(list);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load sales");
      setSales([]);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isLive) return;
    void loadLive();
  }, [isLive]);

  const wonSales = sales.filter((s) => s.stage === "won");
  const totalWon = wonSales.reduce((sum, s) => sum + s.amount, 0);
  const pipelineValue = sales.filter((s) => s.stage !== "won" && s.stage !== "lost").reduce((sum, s) => sum + s.amount, 0);
  const openDeals = sales.filter((s) => s.stage !== "won" && s.stage !== "lost");
  const avgDealSize = wonSales.length > 0 ? totalWon / wonSales.length : 0;

  async function moveSale(sale: Sale, stage: SaleStage) {
    if (sale.stage === stage) return;
    if (!isLive) {
      setSales((prev) => prev.map((s) => (s.id === sale.id ? { ...s, stage } : s)));
      return;
    }
    setError(null);
    const res = await fetch(`/api/proxy/sales/${sale.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message ?? "Failed to update stage");
      return;
    }
    const updated = json.data as Sale;
    setSales((prev) => prev.map((s) => (s.id === sale.id ? updated : s)));
  }

  async function createSale(e: React.FormEvent) {
    e.preventDefault();
    if (!isLive || !saleLeadId) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const amountEuros = Number(saleAmount);
      const body: Record<string, unknown> = { leadId: saleLeadId };
      if (saleProductId) body.productId = saleProductId;
      if (Number.isFinite(amountEuros) && amountEuros > 0) {
        body.amountCents = Math.round(amountEuros * 100);
      }
      const res = await fetch("/api/proxy/sales", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message ?? "Create sale failed");
      setSales((prev) => [json.data as Sale, ...prev]);
      setShowSale(false);
      setSaleLeadId("");
      setSaleProductId("");
      setSaleAmount("");
      setMessage("Sale created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create sale failed");
    } finally {
      setSaving(false);
    }
  }

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!isLive) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const priceEuros = Number(productPrice);
      const res = await fetch("/api/proxy/sales/products", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sku: productSku.trim(),
          name: productName.trim(),
          priceCents: Math.round(priceEuros * 100),
          commissionPct: Number(productComm) || 0,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message ?? "Create product failed");
      const p = json.data as Record<string, unknown>;
      setProducts((prev) => [
        {
          id: String(p.id),
          sku: String(p.sku),
          name: String(p.name),
          priceCents: Number(p.priceCents ?? 0),
          commissionPct: Number(p.commissionPct ?? 0),
          deals: 0,
          active: Boolean(p.active),
        },
        ...prev,
      ]);
      setShowProduct(false);
      setProductSku("");
      setProductName("");
      setProductPrice("");
      setProductComm("10");
      setMessage("Product created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create product failed");
    } finally {
      setSaving(false);
    }
  }

  const handleDrop = (stage: SaleStage) => {
    if (dragSale) void moveSale(dragSale, stage);
    setDragSale(null);
  };

  function productPriceCents(p: Product): number {
    return p.priceCents ?? p.price ?? 0;
  }
  function productCommPct(p: Product): number {
    return p.commissionPct ?? p.comm ?? 0;
  }

  return (
    <div className={styles.page}>
      {isLive ? (
        <p className={shared.bannerLive}>
          Live Sales CRM — deals and products are tenant-scoped. Drag cards to change stage.
        </p>
      ) : (
        <p className={shared.bannerDemo}>{dict.common.demoBanner}</p>
      )}

      {error ? <p className={shared.bannerLive} style={{ color: "var(--danger, #b91c1c)" }}>{error}</p> : null}
      {message ? <p className={shared.bannerLive}>{message}</p> : null}

      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1>{demo.pageSales}</h1>
          <p>{demo.pageSalesLead}</p>
        </div>
        <div className={styles.headerActions}>
          <button
            className={styles.btn}
            type="button"
            disabled={isLive && loading}
            onClick={() => setShowSale(true)}
          >
            + New Sale
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            type="button"
            disabled={isLive && loading}
            onClick={() => setShowProduct(true)}
          >
            + Add Product
          </button>
        </div>
      </div>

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

      {loading ? <p className={styles.dealMeta}>Loading pipeline…</p> : null}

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
                    draggable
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
                <tr key={p.id ?? p.sku}>
                  <td className={local.sku}>{p.sku}</td>
                  <td className={local.productName}>{p.name}</td>
                  <td className={local.price}>{(productPriceCents(p) / 100).toFixed(2)} €</td>
                  <td>{productCommPct(p)}%</td>
                  <td>{p.deals}</td>
                  <td>
                    <span
                      className={local.statusBadge}
                      style={{
                        color: p.active ? "#22c55e" : "#ef4444",
                        borderColor: p.active ? "#22c55e40" : "#ef444440",
                        background: p.active ? "#22c55e12" : "#ef444412",
                      }}
                    >
                      {p.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showSale ? (
        <div className={local.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowSale(false)}>
          <form className={local.modal} onSubmit={createSale}>
            <h2>New sale</h2>
            {!isLive ? (
              <p className={styles.dealMeta}>Demo mode — switch to live to persist deals.</p>
            ) : (
              <>
                <label className={styles.dealMeta}>Lead</label>
                <select
                  className={shared.btnSecondary}
                  style={{ width: "100%", marginBottom: 8 }}
                  value={saleLeadId}
                  onChange={(e) => setSaleLeadId(e.target.value)}
                  required
                >
                  <option value="">Select lead…</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.firstName} {l.lastName}
                    </option>
                  ))}
                </select>
                <label className={styles.dealMeta}>Product (optional)</label>
                <select
                  className={shared.btnSecondary}
                  style={{ width: "100%", marginBottom: 8 }}
                  value={saleProductId}
                  onChange={(e) => {
                    setSaleProductId(e.target.value);
                    const p = products.find((x) => x.id === e.target.value);
                    if (p) setSaleAmount((productPriceCents(p) / 100).toFixed(2));
                  }}
                >
                  <option value="">Custom amount</option>
                  {products.filter((p) => p.active).map((p) => (
                    <option key={p.id ?? p.sku} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <label className={styles.dealMeta}>Amount (€)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={saleAmount}
                  onChange={(e) => setSaleAmount(e.target.value)}
                  required={!saleProductId}
                  style={{ width: "100%", marginBottom: 12 }}
                />
              </>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={!isLive || saving}>
                {saving ? "Saving…" : "Create"}
              </button>
              <button type="button" className={styles.btn} onClick={() => setShowSale(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {showProduct ? (
        <div className={local.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowProduct(false)}>
          <form className={local.modal} onSubmit={createProduct}>
            <h2>Add product</h2>
            {!isLive ? (
              <p className={styles.dealMeta}>Demo mode — switch to live to persist products.</p>
            ) : (
              <>
                <label className={styles.dealMeta}>SKU</label>
                <input value={productSku} onChange={(e) => setProductSku(e.target.value)} required style={{ width: "100%", marginBottom: 8 }} />
                <label className={styles.dealMeta}>Name</label>
                <input value={productName} onChange={(e) => setProductName(e.target.value)} required style={{ width: "100%", marginBottom: 8 }} />
                <label className={styles.dealMeta}>Price (€)</label>
                <input type="number" min={0} step="0.01" value={productPrice} onChange={(e) => setProductPrice(e.target.value)} required style={{ width: "100%", marginBottom: 8 }} />
                <label className={styles.dealMeta}>Commission %</label>
                <input type="number" min={0} max={100} value={productComm} onChange={(e) => setProductComm(e.target.value)} style={{ width: "100%", marginBottom: 12 }} />
              </>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={!isLive || saving}>
                {saving ? "Saving…" : "Create"}
              </button>
              <button type="button" className={styles.btn} onClick={() => setShowProduct(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
