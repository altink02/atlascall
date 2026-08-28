"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "./leads.module.css"; // reuse leads.module.css

export default function CompliancePage() {
  const { locale, dict, role } = getAppContext();
  const [activeTab, setActiveTab] = useState<"suppression" | "rules" | "consent">("suppression");
  const [suppressionTab, setSuppressionTab] = useState<"list" | "import">("list");

  const [newPhone, setNewPhone] = useState("");
  const [suppressionReason, setSuppressionReason] = useState("user_requested");

  const [dncList] = useState([
    { phone: "+33612345678", reason: "user_requested", added: "2026-08-20", by: "Marie Agent", permanent: true },
    { phone: "+33698765432", reason: "wrong_number", added: "2026-08-22", by: "Luc Agent", permanent: true },
    { phone: "+33711223344", reason: "legal", added: "2026-08-25", by: "Marie Agent", permanent: false, expiresAt: "2027-08-25" },
    { phone: "+33655443322", reason: "internal_blacklist", added: "2026-08-26", by: "System", permanent: true },
  ]);

  const handleAddDnc = () => {
    if (!newPhone) return;
    console.log("Adding to DNC:", { phone: newPhone, reason: suppressionReason });
    setNewPhone("");
  };

  const handleExportDnc = () => {
    const csv = ["phone,reason,added,permanent", ...dncList.map((e) => `${e.phone},${e.reason},${e.added},${e.permanent}`)].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "suppression-list.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/compliance">
      <div className={styles.container}>
        <div style={{ marginBottom: "1.5rem" }}>
          <h1 style={{ margin: "0 0 0.25rem" }}>Compliance Center</h1>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
            Manage suppression lists, consent tracking, and calling rules for France (CNIL/ARCEP)
          </p>
        </div>

        {/* Compliance Score */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          {[
            { label: "DNC Entries", value: dncList.length.toString(), icon: "🚫", ok: true },
            { label: "Consent Coverage", value: "94%", icon: "✓", ok: true },
            { label: "Compliance Blocks", value: "12", icon: "🛑", ok: false },
            { label: "Last Import", value: "2026-08-25", icon: "📥", ok: true },
          ].map(({ label, value, icon, ok }) => (
            <div key={label} style={{ flex: 1, minWidth: 100, padding: "0.75rem 1rem", borderRadius: "0.6rem", border: `1px solid ${ok ? "var(--line)" : "#f59e0b"}`, background: "var(--panel)", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              <span style={{ fontSize: "1.3rem" }}>{icon}</span>
              <span style={{ fontSize: "1.1rem", fontWeight: 700 }}>{value}</span>
              <span style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
          {[
            { key: "suppression", label: "🚫 Suppression List (DNC)" },
            { key: "consent", label: "✓ Consent Tracking" },
            { key: "rules", label: "📋 Compliance Rules" },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as typeof activeTab)}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.5rem",
                border: `1px solid ${activeTab === key ? "var(--accent)" : "var(--line)"}`,
                background: activeTab === key ? "var(--accent)" : "transparent",
                color: activeTab === key ? "#fff" : "var(--fg)",
                font: "inherit",
                fontSize: "0.88rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s",
              }}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        {/* Suppression List Tab */}
        {activeTab === "suppression" && (
          <>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
              <button
                onClick={() => setSuppressionTab("list")}
                style={{
                  padding: "0.35rem 0.75rem", borderRadius: "0.4rem",
                  border: `1px solid ${suppressionTab === "list" ? "var(--accent)" : "var(--line)"}`,
                  background: suppressionTab === "list" ? "var(--accent)" : "transparent",
                  color: suppressionTab === "list" ? "#fff" : "var(--fg)",
                  font: "inherit", fontSize: "0.82rem", fontWeight: 500, cursor: "pointer",
                }}
                type="button"
              >
                View List ({dncList.length})
              </button>
              <button
                onClick={() => setSuppressionTab("import")}
                style={{
                  padding: "0.35rem 0.75rem", borderRadius: "0.4rem",
                  border: `1px solid ${suppressionTab === "import" ? "var(--accent)" : "var(--line)"}`,
                  background: suppressionTab === "import" ? "var(--accent)" : "transparent",
                  color: suppressionTab === "import" ? "#fff" : "var(--fg)",
                  font: "inherit", fontSize: "0.82rem", fontWeight: 500, cursor: "pointer",
                }}
                type="button"
              >
                📥 Import CSV
              </button>
              <button
                onClick={handleExportDnc}
                style={{
                  padding: "0.35rem 0.75rem", borderRadius: "0.4rem",
                  border: "1px solid var(--line)", background: "transparent",
                  color: "var(--fg)", font: "inherit", fontSize: "0.82rem", fontWeight: 500, cursor: "pointer",
                }}
                type="button"
              >
                📤 Export
              </button>
            </div>

            {suppressionTab === "list" && (
              <>
                {/* Add single number */}
                <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap", alignItems: "flex-end" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", flex: 1, minWidth: 200 }}>
                    <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--muted)" }}>Add Phone Number</label>
                    <input
                      type="tel"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="+33612345678"
                      style={{ height: "2.5rem", padding: "0 0.7rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "color-mix(in srgb, var(--bg) 60%, transparent)", color: "var(--fg)", font: "inherit", fontSize: "0.88rem" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", minWidth: 160 }}>
                    <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--muted)" }}>Reason</label>
                    <select
                      value={suppressionReason}
                      onChange={(e) => setSuppressionReason(e.target.value)}
                      style={{ height: "2.5rem", padding: "0 0.5rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "var(--panel)", color: "var(--fg)", font: "inherit", fontSize: "0.88rem" }}
                    >
                      <option value="user_requested">User Requested</option>
                      <option value="legal">Legal / Court Order</option>
                      <option value="wrong_number">Wrong Number</option>
                      <option value="internal_blacklist">Internal Blacklist</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <button
                    onClick={handleAddDnc}
                    style={{ height: "2.5rem", padding: "0 1rem", borderRadius: "0.45rem", border: "none", background: "var(--accent)", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer" }}
                    type="button"
                  >
                    + Add to DNC
                  </button>
                </div>

                {/* DNC Table */}
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Phone Number</th>
                        <th>Reason</th>
                        <th>Added</th>
                        <th>By</th>
                        <th>Type</th>
                        <th>Expires</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dncList.map((entry) => (
                        <tr key={entry.phone}>
                          <td><code style={{ fontFamily: "monospace", fontSize: "0.88rem" }}>{entry.phone}</code></td>
                          <td>
                            <span style={{ fontSize: "0.8rem", padding: "0.15rem 0.4rem", borderRadius: "0.3rem", border: "1px solid var(--line)", background: "var(--panel)" }}>
                              {entry.reason.replace("_", " ")}
                            </span>
                          </td>
                          <td style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{entry.added}</td>
                          <td style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{entry.by}</td>
                          <td>
                            <span style={{ fontSize: "0.75rem", fontWeight: 600, color: entry.permanent ? "#ef4444" : "#3b82f6" }}>
                              {entry.permanent ? "PERMANENT" : "Temporary"}
                            </span>
                          </td>
                          <td style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{entry.expiresAt || "—"}</td>
                          <td>
                            <button className={styles.actionBtn} title="Remove" type="button" style={{ color: "#ef4444" }}>
                              🗑
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {suppressionTab === "import" && (
              <div style={{ border: "2px dashed var(--line)", borderRadius: "0.75rem", padding: "2.5rem", textAlign: "center", cursor: "pointer" }}>
                <div style={{ fontSize: "2.5rem", opacity: 0.4 }}>📄</div>
                <p style={{ fontSize: "0.92rem", color: "var(--muted)", margin: "0.75rem 0 0.25rem" }}>Drop CSV file here or click to browse</p>
                <p style={{ fontSize: "0.8rem", color: "var(--muted)", margin: 0 }}>CSV must have a "phone" column. Max 100,000 rows.</p>
              </div>
            )}
          </>
        )}

        {/* Consent Tracking Tab */}
        {activeTab === "consent" && (
          <>
            <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
              {[
                { label: "Leads with Consent", value: "142", pct: "94%", color: "#22c55e" },
                { label: "Consent Pending", value: "8", pct: "5%", color: "#f59e0b" },
                { label: "Consent Denied/Expired", value: "2", pct: "1%", color: "#ef4444" },
                { label: "Total Leads", value: "152", pct: "100%", color: "var(--muted)" },
              ].map(({ label, value, pct, color }) => (
                <div key={label} style={{ flex: 1, minWidth: 100, padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <span style={{ fontSize: "1.2rem", fontWeight: 700, color }}>{value}</span>
                  <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>{label}</span>
                  <div style={{ height: 3, borderRadius: 999, background: "var(--line)", marginTop: "0.25rem" }}>
                    <div style={{ height: "100%", borderRadius: 999, background: color, width: pct }} />
                  </div>
                </div>
              ))}
            </div>

            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>France Consent Requirements</h3>
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden", marginBottom: "1rem" }}>
              {[
                { rule: "B2C Consumer Consent", required: "Explicit written or recorded verbal consent", source: "CNIL, Art. L.34-5 CPCE", status: "active" },
                { rule: "B2B Implied Consent", required: "Reasonable expectation of contact (soft opt-in)", source: "ARCEP + CNIL guidelines", status: "active" },
                { rule: "DNC Registry Check", required: "Bloctel.fr check before each campaign", source: "Loi n°2014-344", status: "active" },
                { rule: "Consent Proof Storage", required: "Store evidence: source, date, wording version", source: "CNIL RGPD Art. 7", status: "active" },
                { rule: "Retention Limit", required: "Consent valid max 3 years or until withdrawal", source: "CNIL recommendation", status: "active" },
              ].map((rule, i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "0.5rem", padding: "0.85rem 1rem", borderBottom: i < 4 ? "1px solid var(--line)" : "none", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{rule.rule}</span>
                    <p style={{ margin: "0.15rem 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>{rule.required}</p>
                  </div>
                  <div style={{ fontSize: "0.72rem", color: "var(--muted)", borderLeft: "1px solid var(--line)", paddingLeft: "0.75rem" }}>
                    Source: {rule.source}
                  </div>
                  <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#22c55e", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    ✓ Active
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Compliance Rules Tab */}
        {activeTab === "rules" && (
          <>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Active Calling Rules</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1.5rem" }}>
              {[
                { icon: "🕐", title: "Calling Hours", value: "09:00 – 18:00", sub: "Mon–Fri (FR timezone)" },
                { icon: "🔁", title: "Max Attempts", value: "3 per lead", sub: "Per campaign" },
                { icon: "📏", title: "Retry Delay", value: "30 min minimum", sub: "After no-answer" },
                { icon: "🏳️", title: "Country Filter", value: "France only", sub: "E.164 +33 validation" },
              ].map(({ icon, title, value, sub }) => (
                <div key={title} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.35rem" }}>
                    <span>{icon}</span>
                    <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{title}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700" }}>{value}</p>
                  <p style={{ margin: "0.15rem 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>{sub}</p>
                </div>
              ))}
            </div>

            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Compliance Check Engine</h3>
            <p style={{ color: "var(--muted)", fontSize: "0.88rem", marginBottom: "1rem" }}>
              Before every outbound call, the system checks all of the following in order:
            </p>
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden" }}>
              {[
                { step: 1, check: "Suppression List Check", desc: "Is the phone number in the DNC?", result: "BLOCK if found" },
                { step: 2, check: "Consent Check", desc: "Does the lead have valid, non-expired consent?", result: "BLOCK if missing" },
                { step: 3, check: "Calling Hours Check", desc: "Is it within business hours (09:00–18:00, Mon–Fri)?", result: "BLOCK if outside" },
                { step: 4, check: "Attempt Limit Check", desc: "Has the lead been called fewer than max attempts?", result: "BLOCK if exceeded" },
                { step: 5, check: "Campaign State Check", desc: "Is the campaign in Running state?", result: "BLOCK if not" },
                { step: 6, check: "Phone Number Check", desc: "Is the CLI (caller ID) verified and active?", result: "BLOCK if invalid" },
                { step: 7, check: "Agent Eligibility", desc: "Is the assigned agent active and authorized?", result: "BLOCK if not" },
              ].map(({ step, check, desc, result }, i) => (
                <div key={step} style={{ display: "grid", gridTemplateColumns: "2rem 1fr auto", gap: "0.5rem", padding: "0.75rem 1rem", borderBottom: i < 6 ? "1px solid var(--line)" : "none", alignItems: "center" }}>
                  <span style={{ width: 28, height: 28, borderRadius: "50%", background: "color-mix(in srgb, var(--accent) 20%, transparent)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.82rem", flexShrink: 0 }}>
                    {step}
                  </span>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{check}</span>
                    <p style={{ margin: "0.1rem 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>{desc}</p>
                  </div>
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#ef4444", background: "color-mix(in srgb, #ef4444 10%, transparent)", padding: "0.2rem 0.5rem", borderRadius: "0.3rem" }}>
                    {result}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
