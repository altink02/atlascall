"use client";

import { useState } from "react";
import styles from "../leads/leads.module.css";
import cStyles from "./compliance.module.css";
import { useDictionary } from "@/i18n/client-dict";

export function ComplianceClient() {
  const dict = useDictionary();
  const cp = dict.compliancePage;
  const demo = dict.demo;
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
    <div className={styles.container}>
      <div className={cStyles.pageHead}>
        <h1>{demo.pageCompliance}</h1>
        <p>{demo.pageComplianceLead}</p>
      </div>

      <div className={cStyles.statsRow}>
        {[
          { label: cp.statDncEntries, value: dncList.length.toString(), icon: "🚫", ok: true },
          { label: cp.statConsentCoverage, value: "94%", icon: "✓", ok: true },
          { label: cp.statComplianceBlocks, value: "12", icon: "🛑", ok: false },
          { label: cp.statLastImport, value: "2026-08-25", icon: "📥", ok: true },
        ].map(({ label, value, icon, ok }) => (
          <div key={label} className={`${cStyles.statCard} ${!ok ? cStyles.statCardWarn : ""}`}>
            <span className={cStyles.statIcon}>{icon}</span>
            <span className={cStyles.statValue}>{value}</span>
            <span className={cStyles.statLabel}>{label}</span>
          </div>
        ))}
      </div>

      <div className={cStyles.tabRow}>
        {([
          { key: "suppression" as const, label: cp.tabSuppression },
          { key: "consent" as const, label: cp.tabConsent },
          { key: "rules" as const, label: cp.tabRules },
        ]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`${cStyles.tabBtn} ${activeTab === key ? cStyles.tabBtnActive : ""}`}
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
              <div className={cStyles.addForm}>
                <div className={cStyles.formField}>
                  <label className={cStyles.formLabel}>{cp.addPhoneLabel}</label>
                  <input
                    type="tel"
                    className={cStyles.formInput}
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder={cp.phonePlaceholder}
                  />
                </div>
                <div className={cStyles.formField}>
                  <label className={cStyles.formLabel}>{cp.reasonLabel}</label>
                  <select
                    className={cStyles.formSelect}
                    value={suppressionReason}
                    onChange={(e) => setSuppressionReason(e.target.value)}
                  >
                    <option value="user_requested">{cp.reasonUserRequested}</option>
                    <option value="legal">{cp.reasonLegal}</option>
                    <option value="wrong_number">{cp.reasonWrongNumber}</option>
                    <option value="internal_blacklist">{cp.reasonInternalBlacklist}</option>
                    <option value="other">{cp.reasonOther}</option>
                  </select>
                </div>
                <button onClick={handleAddDnc} className={cStyles.addBtn} type="button">
                  {cp.addToDnc}
                </button>
              </div>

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
                          <button className={styles.actionBtn} title="Remove" type="button" style={{ color: "#ef4444" }}>🗑</button>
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
          <div className={cStyles.statsRow}>
            {[
              { label: "Leads with Consent", value: "142", pct: "94%", barColor: "#22c55e" },
              { label: "Consent Pending", value: "8", pct: "5%", barColor: "#f59e0b" },
              { label: "Consent Denied/Expired", value: "2", pct: "1%", barColor: "#ef4444" },
              { label: "Total Leads", value: "152", pct: "100%", barColor: "var(--muted)" },
            ].map(({ label, value, pct, barColor }) => (
              <div key={label} className={cStyles.consentCard}>
                <span className={cStyles.consentValue} style={{ color: barColor }}>{value}</span>
                <span className={cStyles.statLabel}>{label}</span>
                <div className={cStyles.consentBar}>
                  <div className={cStyles.consentBarFill} style={{ background: barColor, width: pct }} />
                </div>
              </div>
            ))}
          </div>

          <h3 className={cStyles.sectionTitle}>France Consent Requirements</h3>
          <div className={cStyles.panel}>
            {[
              { rule: "B2C Consumer Consent", required: "Explicit written or recorded verbal consent", source: "CNIL, Art. L.34-5 CPCE", status: "active" },
              { rule: "B2B Implied Consent", required: "Reasonable expectation of contact (soft opt-in)", source: "ARCEP + CNIL guidelines", status: "active" },
              { rule: "DNC Registry Check", required: "Bloctel.fr check before each campaign", source: "Loi n°2014-344", status: "active" },
              { rule: "Consent Proof Storage", required: "Store evidence: source, date, wording version", source: "CNIL RGPD Art. 7", status: "active" },
              { rule: "Retention Limit", required: "Consent valid max 3 years or until withdrawal", source: "CNIL recommendation", status: "active" },
            ].map((rule, i) => (
              <div key={i} className={cStyles.ruleRow}>
                <div>
                  <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{rule.rule}</span>
                  <p style={{ margin: "0.15rem 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>{rule.required}</p>
                </div>
                <div className={cStyles.ruleSource}>Source: {rule.source}</div>
                <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#22c55e" }}>✓ Active</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Compliance Rules Tab */}
      {activeTab === "rules" && (
        <>
          <h3 className={cStyles.sectionTitle}>Active Calling Rules</h3>
          <div className={cStyles.rulesGrid}>
            {[
              { icon: "🕐", title: "Calling Hours", value: "09:00 – 18:00", sub: "Mon–Fri (FR timezone)" },
              { icon: "🔁", title: "Max Attempts", value: "3 per lead", sub: "Per campaign" },
              { icon: "📏", title: "Retry Delay", value: "30 min minimum", sub: "After no-answer" },
              { icon: "🏳️", title: "Country Filter", value: "France only", sub: "E.164 +33 validation" },
            ].map(({ icon, title, value, sub }) => (
              <div key={title} className={cStyles.ruleCard}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.35rem" }}>
                  <span>{icon}</span>
                  <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{title}</span>
                </div>
                <p style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700 }}>{value}</p>
                <p style={{ margin: "0.15rem 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>{sub}</p>
              </div>
            ))}
          </div>

          <h3 className={cStyles.sectionTitle}>Compliance Check Engine</h3>
          <p style={{ color: "var(--muted)", fontSize: "0.88rem", marginBottom: "1rem" }}>
            Before every outbound call, the system checks all of the following in order:
          </p>
          <div className={cStyles.panel}>
            {[
              { step: 1, check: "Suppression List Check", desc: "Is the phone number in the DNC?", result: "BLOCK if found" },
              { step: 2, check: "Consent Check", desc: "Does the lead have valid, non-expired consent?", result: "BLOCK if missing" },
              { step: 3, check: "Calling Hours Check", desc: "Is it within business hours (09:00–18:00, Mon–Fri)?", result: "BLOCK if outside" },
              { step: 4, check: "Attempt Limit Check", desc: "Has the lead been called fewer than max attempts?", result: "BLOCK if exceeded" },
              { step: 5, check: "Campaign State Check", desc: "Is the campaign in Running state?", result: "BLOCK if not" },
              { step: 6, check: "Phone Number Check", desc: "Is the CLI (caller ID) verified and active?", result: "BLOCK if invalid" },
              { step: 7, check: "Agent Eligibility", desc: "Is the assigned agent active and authorized?", result: "BLOCK if not" },
            ].map(({ step, check, desc, result }) => (
              <div key={step} className={cStyles.checkRow}>
                <span className={cStyles.stepNum}>{step}</span>
                <div>
                  <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{check}</span>
                  <p style={{ margin: "0.1rem 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>{desc}</p>
                </div>
                <span className={cStyles.checkResult}>{result}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
