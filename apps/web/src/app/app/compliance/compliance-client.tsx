"use client";

import { useState, useEffect, useCallback } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { ModuleInfo } from "@/components/module-info";
import { useToast } from "@/components/app-toast";
import cStyles from "./compliance.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type ApiSuppression } from "@/lib/live-api";

type DncRow = {
  id?: string;
  phone: string;
  reason: string;
  added: string;
  by: string;
  permanent: boolean;
  expiresAt?: string;
};

const DEMO_DNC: DncRow[] = [
  { phone: "+33612345678", reason: "user_requested", added: "2026-08-20", by: "Marie Agent", permanent: true },
  { phone: "+33698765432", reason: "wrong_number", added: "2026-08-22", by: "Luc Agent", permanent: true },
];

type Props = { authMode?: AuthMode };

export function ComplianceClient({ authMode = "demo" }: Props) {
  const dict = useDictionary();
  const cp = dict.compliancePage;
  const demo = dict.demo;
  const mi = dict.moduleInfo;
  const { notify } = useToast();
  const isLive = authMode === "real";

  const [activeTab, setActiveTab] = useState<"suppression" | "rules" | "consent">("suppression");
  const [suppressionTab, setSuppressionTab] = useState<"list" | "import">("list");
  const [newPhone, setNewPhone] = useState("");
  const [suppressionReason, setSuppressionReason] = useState("user_requested");
  const [bulkPhones, setBulkPhones] = useState("");
  const [dncList, setDncList] = useState<DncRow[]>(isLive ? [] : DEMO_DNC);
  const [loading, setLoading] = useState(isLive);

  const load = useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    const res = await proxyJson<ApiSuppression[]>("compliance/suppressions");
    if (res.ok && res.data) {
      setDncList(
        res.data.map((e) => ({
          id: e.id,
          phone: e.phone,
          reason: e.reason,
          added: e.createdAt.slice(0, 10),
          by: "API",
          permanent: e.permanent,
          ...(e.expiresAt ? { expiresAt: e.expiresAt.slice(0, 10) } : {}),
        })),
      );
    }
    setLoading(false);
  }, [isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddDnc = async () => {
    if (!newPhone) return;
    if (isLive) {
      const res = await proxyJson("compliance/suppressions", {
        method: "POST",
        body: JSON.stringify({ phone: newPhone, reason: suppressionReason, permanent: true }),
      });
      if (!res.ok) {
        notify(res.error ?? "Failed", "error");
        return;
      }
      setNewPhone("");
      notify(dict.common.save ?? "Added", "success");
      void load();
      return;
    }
    setDncList((prev) => [
      { phone: newPhone, reason: suppressionReason, added: new Date().toISOString().slice(0, 10), by: "You", permanent: true },
      ...prev,
    ]);
    setNewPhone("");
  };

  const handleBulkImport = async () => {
    const phones = bulkPhones.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
    if (!phones.length) return;
    if (isLive) {
      const res = await proxyJson("compliance/suppressions/bulk", {
        method: "POST",
        body: JSON.stringify({ phones, reason: suppressionReason, permanent: true }),
      });
      if (!res.ok) {
        notify(res.error ?? "Failed", "error");
        return;
      }
      setBulkPhones("");
      notify(`${phones.length} added`, "success");
      void load();
      return;
    }
    setDncList((prev) => [
      ...phones.map((phone) => ({
        phone,
        reason: suppressionReason,
        added: new Date().toISOString().slice(0, 10),
        by: "Import",
        permanent: true,
      })),
      ...prev,
    ]);
    setBulkPhones("");
  };

  const handleRemove = async (row: DncRow) => {
    if (isLive && row.id) {
      await proxyJson(`compliance/suppressions/${row.id}`, { method: "DELETE" });
      void load();
      return;
    }
    setDncList((prev) => prev.filter((e) => e.phone !== row.phone));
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
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.compliance}
        title={demo.pageCompliance}
        lead={demo.pageComplianceLead}
        actions={
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.compliance}
          />
        }
      />

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}

      <div className={shared.statsRow}>
        {[
          { label: cp.statDncEntries, value: dncList.length.toString(), icon: "🚫", ok: true },
          { label: cp.statConsentCoverage, value: isLive ? "—" : "94%", icon: "✓", ok: true },
          { label: cp.statComplianceBlocks, value: isLive ? "—" : "12", icon: "🛑", ok: false },
          { label: cp.statLastImport, value: dncList[0]?.added ?? "—", icon: "📥", ok: true },
        ].map(({ label, value, icon, ok }) => (
          <article key={label} className={`${shared.statCard} ${!ok ? cStyles.statCardWarn : ""}`}>
            <span className={cStyles.statIcon} aria-hidden="true">{icon}</span>
            <span className={shared.statValue}>{value}</span>
            <span className={shared.statLabel}>{label}</span>
          </article>
        ))}
      </div>

      <div className={shared.toolbar}>
        <div className={shared.toolbarLeftScroll} role="tablist" aria-label={cp.tabSuppression}>
          {(["suppression", "rules", "consent"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={activeTab === tab ? shared.chipActive : shared.chip}
              onClick={() => setActiveTab(tab)}
            >
              {tab === "suppression" ? cp.tabSuppression : tab === "rules" ? cp.tabRules : cp.tabConsent}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "suppression" && (
        <>
          <div className={shared.toolbar}>
            <div className={shared.toolbarLeftScroll}>
              <button type="button" className={suppressionTab === "list" ? shared.chipActive : shared.chip} onClick={() => setSuppressionTab("list")}>
                {cp.tabSuppression}
              </button>
              <button type="button" className={suppressionTab === "import" ? shared.chipActive : shared.chip} onClick={() => setSuppressionTab("import")}>
                {cp.importCsv}
              </button>
            </div>
            <button type="button" className={shared.btnSecondary} onClick={handleExportDnc}>{cp.export}</button>
          </div>

          {suppressionTab === "list" ? (
            <>
              <div className={cStyles.addForm}>
                <input className={shared.input} placeholder={cp.phonePlaceholder} value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
                <select className={shared.input} value={suppressionReason} onChange={(e) => setSuppressionReason(e.target.value)}>
                  <option value="user_requested">{cp.reasonUserRequested}</option>
                  <option value="legal">{cp.reasonLegal}</option>
                  <option value="wrong_number">{cp.reasonWrongNumber}</option>
                  <option value="internal_blacklist">{cp.reasonInternalBlacklist}</option>
                </select>
                <button type="button" className={shared.btnPrimary} onClick={() => void handleAddDnc()}>{cp.addToDnc}</button>
              </div>
              {loading ? <p>{dict.common.loading}</p> : null}
              <div className={shared.tableScroll}>
                <table className={cStyles.table}>
                  <thead>
                    <tr>
                      <th>{cp.colPhone}</th>
                      <th>{cp.colReason}</th>
                      <th>{cp.colAdded}</th>
                      <th>{cp.colType}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {dncList.map((entry) => (
                      <tr key={entry.id ?? entry.phone}>
                        <td>{entry.phone}</td>
                        <td>{entry.reason}</td>
                        <td>{entry.added}</td>
                        <td>{entry.permanent ? cp.typePermanent : cp.typeTemporary}</td>
                        <td>
                          <button type="button" className={shared.btnIcon} onClick={() => void handleRemove(entry)}>🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className={cStyles.importPanel}>
              <textarea
                className={cStyles.textarea}
                rows={6}
                placeholder={cp.dropCsvHint}
                value={bulkPhones}
                onChange={(e) => setBulkPhones(e.target.value)}
              />
              <button type="button" className={`${shared.btnPrimary} ${cStyles.importSubmit}`} onClick={() => void handleBulkImport()}>{cp.importCsv}</button>
            </div>
          )}
        </>
      )}

      {activeTab === "rules" && (
        <div className={cStyles.rulesPanel}>
          <p>{cp.checkEngineLead}</p>
          <ul>
            <li>{cp.check1Title}: {cp.check1Desc}</li>
            <li>{cp.check3Title}: {cp.ruleCallingHoursValue}</li>
            <li>{cp.check4Title}: {cp.ruleMaxAttemptsValue}</li>
          </ul>
        </div>
      )}

      {activeTab === "consent" && (
        <div className={cStyles.rulesPanel}>
          <p>{cp.consentLeadsWith}</p>
        </div>
      )}
    </div>
  );
}
