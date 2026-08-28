"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";

const DEMO_NUMBERS = [
  { id: "n1", e164: "+33184990042", country: "FR", region: "Paris", kind: "geographic", status: "assigned", monthlyPrice: 149, campaign: "FR B2B Sales", agent: null },
  { id: "n2", e164: "+33123456789", country: "FR", region: "Lyon", kind: "geographic", status: "available", monthlyPrice: 149, campaign: null, agent: null },
  { id: "n3", e164: "+33612345678", country: "FR", region: "National", kind: "mobile", status: "available", monthlyPrice: 249, campaign: null, agent: null },
  { id: "n4", e164: "+33800123456", country: "FR", region: "National", kind: "tollfree", status: "provisioning", monthlyPrice: 499, campaign: null, agent: null },
];

const KIND_LABELS: Record<string, string> = {
  geographic: "Geographic",
  mobile: "Mobile",
  national: "National",
  tollfree: "Toll-Free",
};

const STATUS_COLORS: Record<string, string> = {
  available: "#22c55e",
  assigned: "#3b82f6",
  provisioning: "#f59e0b",
  reserved: "#8b5cf6",
  released: "#6b7280",
};

export default function NumbersPage() {
  const { locale, dict, role } = getAppContext();
  const [numbers] = useState(DEMO_NUMBERS);
  const [tab, setTab] = useState<"catalog" | "my_numbers">("my_numbers");

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/numbers">
      <div>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem" }}>Phone Numbers</h1>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
              Manage DID numbers for your outbound campaigns
            </p>
          </div>
          <button style={{ padding: "0.45rem 1rem", borderRadius: "0.45rem", border: "none", background: "var(--accent)", color: "#fff", cursor: "pointer", font: "inherit", fontWeight: 600, fontSize: "0.88rem" }} type="button">
            + Order New Number
          </button>
        </div>

        {/* Summary */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem", marginBottom: "1.5rem" }}>
          {[
            { label: "Total Numbers", value: numbers.length },
            { label: "Available", value: numbers.filter((n) => n.status === "available").length },
            { label: "Assigned", value: numbers.filter((n) => n.status === "assigned").length },
            { label: "Monthly Cost", value: `${(numbers.reduce((s, n) => s + n.monthlyPrice, 0) / 100).toFixed(2)} €` },
          ].map(({ label, value }) => (
            <div key={label} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)", textAlign: "center" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>{value}</div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "0.2rem" }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem" }}>
          {[
            { key: "my_numbers", label: `My Numbers (${numbers.filter((n) => n.status === "assigned").length})` },
            { key: "catalog", label: `Available (${numbers.filter((n) => n.status === "available").length})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key as typeof tab)}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.5rem",
                border: `1px solid ${tab === key ? "var(--accent)" : "var(--line)"}`,
                background: tab === key ? "var(--accent)" : "transparent",
                color: tab === key ? "#fff" : "var(--fg)",
                font: "inherit",
                fontSize: "0.88rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        {/* Numbers table */}
        <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 650 }}>
            <thead>
              <tr>
                {["Number", "Country", "Type", "Region", "Monthly Price", "Status", "Campaign", "Actions"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {numbers.filter((n) => tab === "my_numbers" ? n.status === "assigned" : n.status === "available").map((num, i, arr) => (
                <tr key={num.id} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--line)" : "none" }}>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <code style={{ fontFamily: "monospace", fontSize: "0.9rem", fontWeight: 700 }}>{num.e164}</code>
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem", fontSize: "0.88rem" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      🇫🇷 {num.country}
                    </span>
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <span style={{ fontSize: "0.8rem", padding: "0.15rem 0.45rem", borderRadius: "0.3rem", border: "1px solid var(--line)", background: "var(--panel)", fontWeight: 500 }}>
                      {KIND_LABELS[num.kind]}
                    </span>
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem", fontSize: "0.85rem", color: "var(--muted)" }}>{num.region}</td>
                  <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem", fontWeight: 600 }}>
                    {(num.monthlyPrice / 100).toFixed(2)} €
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700, padding: "0.2rem 0.5rem", borderRadius: "999px", border: `1px solid ${STATUS_COLORS[num.status]}`, color: STATUS_COLORS[num.status], background: `${STATUS_COLORS[num.status]}18`, textTransform: "capitalize" }}>
                      {num.status}
                    </span>
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem", fontSize: "0.85rem", color: num.campaign ? "var(--fg)" : "var(--muted)" }}>
                    {num.campaign || "—"}
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <div style={{ display: "flex", gap: "0.3rem" }}>
                      {num.status === "available" && (
                        <button style={{ padding: "0.25rem 0.5rem", borderRadius: "0.35rem", border: "1px solid var(--line)", background: "var(--accent)", color: "#fff", cursor: "pointer", fontSize: "0.75rem", fontWeight: 600 }} type="button">
                          Assign
                        </button>
                      )}
                      {num.status === "assigned" && (
                        <>
                          <button style={{ padding: "0.25rem 0.5rem", borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.75rem" }} type="button">Test</button>
                          <button style={{ padding: "0.25rem 0.5rem", borderRadius: "0.35rem", border: "1px solid #ef4444", background: "transparent", cursor: "pointer", fontSize: "0.75rem", color: "#ef4444" }} type="button">Release</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* SIP Provider Info */}
        <h2 style={{ margin: "1.5rem 0 0.75rem", fontSize: "1rem" }}>SIP Trunk Configuration</h2>
        <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", padding: "1rem", background: "var(--panel)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            {[
              { label: "SIP Server", value: "sip.atlascall.io" },
              { label: "Port", value: "5060" },
              { label: "Transport", value: "UDP (primary), TLS (secondary)" },
              { label: "Codecs", value: "G.711 μ-law, G.729, Opus" },
            ].map(({ label, value }) => (
              <div key={label}>
                <span style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
                <p style={{ margin: "0.15rem 0 0", fontFamily: "monospace", fontSize: "0.9rem", fontWeight: 600 }}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
