"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DEMO_LEADS } from "@/demo/seed";
import type { DemoLead } from "@/demo/seed";
import type { AuthMode } from "@/auth/session-config";
import styles from "./leads.module.css";
import shared from "@/components/module-page.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useToast } from "@/components/app-toast";
import { useDictionary } from "@/i18n/client-dict";
import { t } from "@/i18n/format";

type Lead = DemoLead;

const STATUS_OPTIONS = ["new", "contacted", "qualified", "interested", "callback", "no_answer", "busy", "do_not_call"];
const PRIORITY_OPTIONS = ["low", "normal", "high", "urgent"];

const CSV_COLUMNS = [
  { key: "skip", labelKey: "skipColumn" as const },
  { key: "firstName", labelKey: "fieldFirstName" as const },
  { key: "lastName", labelKey: "fieldLastName" as const },
  { key: "company", labelKey: "fieldCompany" as const },
  { key: "phone", labelKey: "fieldPhone" as const },
  { key: "email", labelKey: "fieldEmail" as const },
  { key: "jobTitle", labelKey: "fieldJobTitle" as const },
  { key: "city", labelKey: "csvFieldCity" as const },
  { key: "region", labelKey: "csvFieldRegion" as const },
  { key: "country", labelKey: "csvFieldCountry" as const },
  { key: "source", labelKey: "csvFieldSource" as const },
];

type ImportStep = 1 | 2 | 3 | 4;

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.trim().split("\n");
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseRow(lines[0]!);
  const rows = lines.slice(1).map(parseRow);
  return { headers, rows };
}

function parseRow(row: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;
  for (const char of row) {
    if (char === '"') { inQuotes = !inQuotes; continue; }
    if (char === "," && !inQuotes) { values.push(current.trim()); current = ""; continue; }
    current += char;
  }
  values.push(current.trim());
  return values;
}

type LeadFormData = {
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
  email: string;
  jobTitle: string;
  status: string;
  priority: string;
};

const EMPTY_FORM: LeadFormData = {
  firstName: "",
  lastName: "",
  company: "",
  phone: "",
  email: "",
  jobTitle: "",
  status: "new",
  priority: "normal",
};

type ApiLead = {
  id: string;
  firstName: string;
  lastName: string;
  company?: string | null;
  phone: string;
  status: string;
  callAttempts?: number;
};

function mapApiLead(lead: ApiLead): Lead {
  return {
    id: lead.id,
    name: `${lead.firstName} ${lead.lastName}`.trim(),
    company: lead.company?.trim() || "—",
    phone: lead.phone,
    status: lead.status.toLowerCase(),
    attempts: lead.callAttempts ?? 0,
  };
}

type Props = { authMode: AuthMode; canManage?: boolean };

export function LeadsClient({ authMode, canManage = true }: Props) {
  const router = useRouter();
  const dict = useDictionary();
  const lp = dict.leadsPage;
  const demo = dict.demo;
  const mi = dict.moduleInfo;
  const { notify } = useToast();
  const [leads, setLeads] = useState<Lead[]>(authMode === "real" ? [] : DEMO_LEADS);
  const [loading, setLoading] = useState(authMode === "real");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showImport, setShowImport] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState<LeadFormData>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [importStep, setImportStep] = useState<ImportStep>(1);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvContent, setCsvContent] = useState("");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<{ imported: number; duplicates: number; errors: number } | null>(null);
  const [importValidation, setImportValidation] = useState<{
    total: number;
    valid: number;
    duplicates: number;
    invalid: number;
    sampleErrors: string[];
  } | null>(null);
  const [importValidating, setImportValidating] = useState(false);

  type LeadHistoryCall = {
    id: string;
    kind: "call" | "callback" | "note" | "sale";
    date: string;
    title: string;
    detail?: string;
    meta?: string;
  };
  const [drawerLead, setDrawerLead] = useState<Lead | null>(null);
  const [drawerHistory, setDrawerHistory] = useState<LeadHistoryCall[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const openLeadDrawer = useCallback(async (lead: Lead) => {
    setDrawerLead(lead);
    setDrawerHistory([]);
    if (authMode !== "real") {
      setDrawerHistory([
        {
          id: "demo-1",
          kind: "call",
          date: new Date().toISOString(),
          title: "interested",
          detail: "Requested callback next week.",
          meta: "2m 22s",
        },
        {
          id: "demo-2",
          kind: "note",
          date: new Date(Date.now() - 3600000).toISOString(),
          title: "Note · Demo",
          detail: "Prefers afternoon calls.",
        },
      ]);
      return;
    }
    setDrawerLoading(true);
    try {
      const res = await fetch(`/api/proxy/leads/${lead.id}/history`);
      if (!res.ok) throw new Error("history failed");
      const json = await res.json();
      const { mergeLeadTimeline } = await import("@/lib/leads/lead-timeline");
      setDrawerHistory(
        mergeLeadTimeline(json.data).map((item) => ({
          id: item.id,
          kind: item.kind,
          date: item.at,
          title: item.title,
          ...(item.detail ? { detail: item.detail } : {}),
          ...(item.meta ? { meta: item.meta } : {}),
        })),
      );
    } catch {
      notify(lp.importFailed, "error");
    } finally {
      setDrawerLoading(false);
    }
  }, [authMode, lp.importFailed, notify]);

  const loadLeads = useCallback(async () => {
    if (authMode !== "real") return;
    setLoading(true);
    try {
      const res = await fetch("/api/proxy/leads?limit=500");
      if (!res.ok) throw new Error("load failed");
      const json = await res.json();
      const list = (json.data?.leads ?? []) as ApiLead[];
      setLeads(list.map(mapApiLead));
    } catch {
      notify(lp.importFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [authMode, lp.importFailed, notify]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  const filteredLeads = leads.filter((l) => {
    if (search && ![l.name, l.company, l.phone].some((v) => v.toLowerCase().includes(search.toLowerCase()))) return false;
    if (statusFilter && l.status !== statusFilter) return false;
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filteredLeads.length) setSelected(new Set());
    else setSelected(new Set(filteredLeads.map((l) => l.id)));
  };

  const exportCsv = useCallback(() => {
    if (authMode === "real") {
      const q = new URLSearchParams();
      if (search) q.set("search", search);
      if (statusFilter) q.set("status", statusFilter);
      window.open(`/api/proxy/leads/export.csv?${q.toString()}`, "_blank", "noopener,noreferrer");
      return;
    }
    const rows = selected.size > 0 ? leads.filter((l) => selected.has(l.id)) : filteredLeads;
    const headers = ["name", "company", "phone", "status", "attempts"];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      headers.join(","),
      ...rows.map((l) =>
        [l.name, l.company, l.phone, l.status, String(l.attempts)].map(escape).join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredLeads, leads, selected, authMode, search, statusFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsvContent(text);
      const { headers, rows } = parseCSV(text);
      setCsvHeaders(headers);
      setCsvRows(rows);
      const mapping: Record<string, string> = {};
      headers.forEach((h) => {
        const lower = h.toLowerCase();
        if (lower.includes("first") || lower.includes("prenom")) mapping[h] = "firstName";
        else if (lower.includes("last") || lower.includes("nom") || lower.includes("surname")) mapping[h] = "lastName";
        else if (lower.includes("company") || lower.includes("entreprise") || lower.includes("societe")) mapping[h] = "company";
        else if (lower.includes("phone") || lower.includes("tel") || lower.includes("mobile") || lower.includes("numero")) mapping[h] = "phone";
        else if (lower.includes("email") || lower.includes("mail")) mapping[h] = "email";
        else if (lower.includes("job") || lower.includes("title") || lower.includes("fonction") || lower.includes("poste")) mapping[h] = "jobTitle";
        else mapping[h] = "skip";
      });
      setColumnMapping(mapping);
      setImportStep(2);
    };
    reader.readAsText(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type === "text/csv" || file.name.endsWith(".csv"))) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        setCsvContent(text);
        const { headers, rows } = parseCSV(text);
        setCsvHeaders(headers);
        setCsvRows(rows);
        setCsvFile(file);
        setImportStep(2);
      };
      reader.readAsText(file);
    }
  }, []);

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      new: lp.statusNew,
      contacted: lp.statusContacted,
      qualified: lp.statusQualified,
      interested: lp.statusInterested,
      callback: lp.statusCallback,
      no_answer: lp.statusNoAnswer,
      busy: lp.statusBusy,
      do_not_call: lp.statusDoNotCall,
    };
    return map[status] ?? status.replace("_", " ");
  };

  const priorityLabel = (attempts: number) =>
    attempts > 2 ? lp.priorityHigh : lp.priorityNormal;

  const handleDeleteLead = async (id: string) => {
    if (authMode === "demo") {
      setLeads((prev) => prev.filter((l) => l.id !== id));
      return;
    }
    const res = await fetch(`/api/proxy/leads/${id}`, { method: "DELETE" });
    if (!res.ok) {
      notify(lp.deleteFailed, "error");
      return;
    }
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selected.size === 0) return;
    const ids = [...selected];
    if (authMode === "demo") {
      setLeads((prev) => prev.filter((l) => !selected.has(l.id)));
      setSelected(new Set());
      return;
    }
    const res = await fetch("/api/proxy/leads/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", leadIds: ids }),
    });
    if (!res.ok) {
      notify(lp.deleteFailed, "error");
      return;
    }
    notify(t(dict, "leadsPage.bulkDeleted", { count: String(ids.length) }), "success");
    setSelected(new Set());
    void loadLeads();
  };

  const buildImportedLeads = useCallback(() => {
    const imported: Lead[] = [];
    for (const row of csvRows) {
      const data: Record<string, string> = {};
      csvHeaders.forEach((header, idx) => {
        const field = columnMapping[header];
        if (field && field !== "skip") data[field] = row[idx] ?? "";
      });
      const first = data.firstName?.trim();
      const last = data.lastName?.trim();
      const phone = data.phone?.trim();
      if (!first || !last || !phone) continue;
      imported.push({
        id: `import_${Date.now()}_${imported.length}`,
        name: `${first} ${last}`.trim(),
        company: data.company?.trim() || "—",
        phone,
        status: "new",
        attempts: 0,
      });
    }
    return imported;
  }, [columnMapping, csvHeaders, csvRows]);

  const computeLocalValidation = useCallback(() => {
    const phones = new Set<string>();
    let valid = 0;
    let duplicates = 0;
    let invalid = 0;
    const sampleErrors: string[] = [];
    let total = 0;
    for (let i = 0; i < csvRows.length; i++) {
      const row = csvRows[i];
      if (!row?.some((c) => c?.trim())) continue;
      total++;
      const data: Record<string, string> = {};
      csvHeaders.forEach((header, idx) => {
        const field = columnMapping[header];
        if (field && field !== "skip") data[field] = row[idx] ?? "";
      });
      const first = data.firstName?.trim();
      const last = data.lastName?.trim();
      const phone = data.phone?.trim();
      if (!first || !last || !phone) {
        invalid++;
        if (sampleErrors.length < 20) {
          sampleErrors.push(`Row ${i + 2}: missing required field (phone, firstName, or lastName)`);
        }
        continue;
      }
      const key = phone.replace(/\D/g, "");
      if (phones.has(key)) {
        duplicates++;
        continue;
      }
      phones.add(key);
      valid++;
    }
    return { total, valid, duplicates, invalid, sampleErrors };
  }, [columnMapping, csvHeaders, csvRows]);

  const goToValidateStep = useCallback(() => {
    setImportStep(3);
    setImportValidation(null);
    if (authMode !== "real" || !csvContent) {
      setImportValidation(computeLocalValidation());
      return;
    }
    setImportValidating(true);
    void (async () => {
      try {
        const res = await fetch("/api/proxy/leads/import/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csvContent, columnMapping }),
        });
        if (!res.ok) throw new Error("validate failed");
        const json = await res.json();
        const data = json.data as {
          total: number;
          valid: number;
          duplicates: number;
          invalid: number;
          sampleErrors: string[];
        };
        setImportValidation(data);
      } catch {
        notify(lp.importFailed, "error");
        setImportValidation(computeLocalValidation());
      } finally {
        setImportValidating(false);
      }
    })();
  }, [authMode, columnMapping, computeLocalValidation, csvContent, lp.importFailed, notify]);

  const runImport = () => {
    if (authMode === "real" && csvContent) {
      setImportProgress(5);
      void (async () => {
        try {
          const res = await fetch("/api/proxy/leads/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ csvContent, columnMapping }),
          });
          if (!res.ok) throw new Error("import failed");
          const json = await res.json();
          const jobId = json.data?.jobId as string | undefined;
          if (!jobId) throw new Error("no job");

          const poll = async (): Promise<void> => {
            const statusRes = await fetch(`/api/proxy/leads/import/${jobId}`);
            if (!statusRes.ok) throw new Error("status failed");
            const statusJson = await statusRes.json();
            const job = statusJson.data as {
              status: string;
              total: number;
              imported: number;
              duplicates: number;
              errors: string[];
            };
            if (job.status === "processing") {
              const done = job.imported + job.duplicates + (job.errors?.length ?? 0);
              const pct = job.total ? Math.round((done / job.total) * 100) : 50;
              setImportProgress(Math.min(pct, 99));
              setTimeout(() => void poll(), 500);
              return;
            }
            if (job.status === "completed") {
              setImportProgress(100);
              setImportResult({
                imported: job.imported,
                duplicates: job.duplicates,
                errors: job.errors?.length ?? 0,
              });
              setImportStep(4);
              notify(t(dict, "leadsPage.importStarted", { count: String(job.imported) }), "success");
              await loadLeads();
              return;
            }
            throw new Error("import failed");
          };
          await poll();
        } catch {
          notify(lp.importFailed, "error");
          setImportProgress(0);
        }
      })();
      return;
    }

    setImportProgress(0);
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15 + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          const validation = computeLocalValidation();
          const imported = buildImportedLeads();
          // Deduplicate within file by phone digits (matches validation)
          const seen = new Set<string>();
          const accepted: Lead[] = [];
          for (const lead of imported) {
            const key = lead.phone.replace(/\D/g, "");
            if (seen.has(key)) continue;
            seen.add(key);
            accepted.push(lead);
          }
          if (accepted.length) {
            setLeads((prev) => [...accepted, ...prev]);
            notify(t(dict, "leadsPage.importStarted", { count: String(accepted.length) }), "success");
          }
          setImportResult({
            imported: accepted.length,
            duplicates: validation.duplicates,
            errors: validation.invalid,
          });
          setImportStep(4);
        }, 300);
      }
      setImportProgress(Math.min(progress, 99));
    }, 200);
  };

  const resetImport = () => {
    setShowImport(false);
    setImportStep(1);
    setCsvFile(null);
    setCsvContent("");
    setCsvHeaders([]);
    setCsvRows([]);
    setColumnMapping({});
    setImportProgress(0);
    setImportResult(null);
    setImportValidation(null);
    setImportValidating(false);
  };

  const handleAddLead = async () => {
    setFormError("");
    if (!formData.firstName || !formData.lastName || !formData.phone) {
      setFormError(lp.requiredFieldsError);
      return;
    }
    const fullName = `${formData.firstName} ${formData.lastName}`.trim();

    if (authMode === "real") {
      const res = await fetch("/api/proxy/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          company: formData.company || undefined,
          phone: formData.phone,
          email: formData.email || undefined,
          jobTitle: formData.jobTitle || undefined,
          status: formData.status,
          priority: formData.priority,
        }),
      });
      if (!res.ok) {
        setFormError(lp.importFailed);
        return;
      }
      const json = await res.json();
      const created = json.data as ApiLead;
      setLeads((prev) => [mapApiLead(created), ...prev]);
    } else {
      setLeads((prev) => [
        {
          id: `lead_${Date.now()}`,
          name: fullName,
          company: formData.company || "—",
          phone: formData.phone,
          status: formData.status,
          attempts: 0,
        },
        ...prev,
      ]);
    }

    setFormSuccess(t(dict, "leadsPage.leadCreated", { name: fullName }));
    notify(t(dict, "leadsPage.leadCreated", { name: fullName }), "success");
    setFormData(EMPTY_FORM);
    setShowAddForm(false);
    setTimeout(() => setFormSuccess(""), 3000);
  };

  return (
    <>
      <div className={shared.page}>
        <header className={shared.hero}>
          <div>
            <p className={shared.eyebrow}>{dict.nav.leads}</p>
            <h1 className={shared.heroTitle}>{lp.title}</h1>
            <p className={shared.heroLead}>{lp.lead}</p>
          </div>
          <div className={shared.heroActions}>
            {canManage ? (
              <>
                <button className={shared.btnPrimary} onClick={() => setShowAddForm(true)} type="button">
                  {lp.addLead}
                </button>
                <button className={shared.btnSecondary} onClick={() => setShowImport(true)} type="button">
                  {lp.importCsv}
                </button>
              </>
            ) : null}
            <ModuleInfo
              buttonLabel={mi.button}
              closeLabel={mi.close}
              whoLabel={mi.whoUses}
              workflowLabel={mi.workflow}
              rulesLabel={mi.rules}
              content={mi.leads}
            />
          </div>
        </header>

        {loading ? (
          <p className={shared.heroLead}>{dict.common.loading}</p>
        ) : null}

        <div className={shared.toolbar}>
          <div className={shared.toolbarLeft}>
            <div className={shared.searchField}>
              <input
                type="search"
                className={shared.searchInput}
                placeholder={lp.search}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={lp.search}
              />
            </div>
            <select
              className={shared.filterSelect}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={lp.colStatus}
            >
              <option value="">{lp.allStatuses}</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{statusLabel(s)}</option>
              ))}
            </select>
          </div>
          <div className={shared.toolbarRight}>
            <button className={shared.btnSecondary} onClick={exportCsv} type="button">
              {lp.exportCsv}
            </button>
          </div>
        </div>

        {selected.size > 0 && canManage ? (
          <div className={shared.bulkBar}>
            <span className={shared.bulkBarText}>{t(dict, "leadsPage.selected", { count: String(selected.size) })}</span>
            <button className={shared.btnSecondary} type="button" disabled title={lp.comingSoon}>{lp.assignAgent}</button>
            <button className={shared.btnSecondary} type="button" disabled title={lp.comingSoon}>{lp.addTag}</button>
            <button className={shared.btnSecondary} type="button" disabled title={lp.comingSoon}>{lp.changeStatus}</button>
            <button className={shared.btnDanger} type="button" onClick={() => void handleBulkDelete()}>{lp.suppress}</button>
            <button className={shared.btnGhost} style={{ marginLeft: "auto" }} onClick={() => setSelected(new Set())} type="button">{lp.clear}</button>
          </div>
        ) : null}

        <div className={shared.compactStats}>
          {[
            { label: lp.totalLeads, value: leads.length },
            { label: lp.statNew, value: leads.filter((l) => l.status === "new").length },
            { label: lp.statContacted, value: leads.filter((l) => l.status === "contacted").length },
            { label: lp.statInterested, value: leads.filter((l) => l.status === "interested").length },
            { label: lp.statCallbacks, value: leads.filter((l) => l.status === "callback").length },
          ].map(({ label, value }) => (
            <div key={label} className={shared.compactStat}>
              <span className={shared.compactStatValue}>{value}</span>
              <span className={shared.compactStatLabel}>{label}</span>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th><input type="checkbox" className={styles.tableCheckbox} checked={selected.size === filteredLeads.length && filteredLeads.length > 0} onChange={toggleSelectAll} aria-label={lp.selectAll} /></th>
                <th>{lp.colName}</th>
                <th>{lp.colCompany}</th>
                <th>{lp.colPhone}</th>
                <th>{lp.colStatus}</th>
                <th>{lp.colPriority}</th>
                <th>{lp.colAttempts}</th>
                <th>{lp.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.map((lead) => (
                <tr key={lead.id}>
                  <td><input type="checkbox" className={styles.tableCheckbox} checked={selected.has(lead.id)} onChange={() => toggleSelect(lead.id)} aria-label={t(dict, "leadsPage.selectLead", { name: lead.name })} /></td>
                  <td><span className={styles.leadName}>{lead.name}</span></td>
                  <td><span style={{ color: "var(--muted)", fontSize: "0.88rem" }}>{lead.company}</span></td>
                  <td><span className={styles.phoneCell}>{lead.phone}</span></td>
                  <td><span className={`${styles.statusPill} ${styles[lead.status] || ""}`}>{statusLabel(lead.status)}</span></td>
                  <td><span className={`${styles.priorityPill} ${lead.attempts > 2 ? styles.high : styles.normal}`}>{priorityLabel(lead.attempts)}</span></td>
                  <td style={{ textAlign: "center", color: "var(--muted)" }}>{lead.attempts}</td>
                  <td>
                    <div className={styles.actionsCell}>
                      <button className={styles.actionBtn} title={lp.actionView} type="button" onClick={() => void openLeadDrawer(lead)} aria-label={lp.actionView}>👁</button>
                      <button className={styles.actionBtn} title={lp.comingSoon} type="button" disabled aria-label={lp.actionEdit}>✏️</button>
                      <button className={styles.actionBtn} title={lp.actionCall} type="button" onClick={() => router.push(`/app/agent?leadId=${encodeURIComponent(lead.id)}`)} aria-label={lp.actionCall}>📞</button>
                      {canManage ? (
                        <button className={`${styles.actionBtn} ${styles.danger}`} title={lp.actionDelete} type="button" onClick={() => void handleDeleteLead(lead.id)} aria-label={lp.actionDelete}>🗑</button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            {t(dict, "leadsPage.showingLeads", {
              shown: String(filteredLeads.length),
              total: String(leads.length),
            })}
          </span>
          <div className={styles.paginationButtons}>
            <button className={styles.pageBtn} disabled type="button">‹</button>
            <button className={`${styles.pageBtn} ${styles.active}`}>1</button>
            <button className={styles.pageBtn} disabled type="button">›</button>
          </div>
        </div>
      </div>

      {/* ─── Import Modal ─── */}
      {showImport && (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && resetImport()}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>📥 {lp.importTitle}</h2>
              <button className={styles.modalClose} onClick={resetImport} type="button">✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.wizardSteps}>
                {([lp.importStepUpload, lp.importStepMap, lp.importStepValidate, lp.importStepImport] as const).map((label, idx) => {
                  const step = (idx + 1) as ImportStep;
                  const isDone = importStep > step;
                  const isActive = importStep === step;
                  return (
                    <span key={step} style={{ display: "contents" }}>
                      <div className={`${styles.wizardStep} ${isActive ? styles.active : ""} ${isDone ? styles.done : ""}`}>
                        <span className={styles.wizardStepNum}>{isDone ? "✓" : step}</span>
                        <span>{label}</span>
                      </div>
                      {idx < 3 && <div key={`conn-${idx}`} className={styles.wizardConnector} />}
                    </span>
                  );
                })}
              </div>

              {importStep === 1 && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv"
                    style={{ display: "none" }}
                    onChange={handleFileChange}
                    aria-label="Upload CSV file"
                  />
                  <div
                    className={styles.uploadArea}
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                  >
                    <div className={styles.uploadIcon}>📄</div>
                    <p className={styles.uploadText}>{lp.importDrop}</p>
                    <p className={styles.uploadSubtext}>{lp.importFormat}</p>
                    <p className={styles.uploadSubtext}>{authMode === "real" ? lp.liveImportNote : lp.demoImportNote}</p>
                  </div>
                  <div className={styles.message} style={{ marginTop: "1rem", flexDirection: "column", alignItems: "flex-start" }}>
                    <p style={{ fontWeight: 600, margin: "0 0 0.25rem" }}>{lp.importRequiredCols}</p>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>{lp.importRequiredDetail}</p>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={styles.btnSecondary} onClick={resetImport} type="button">{dict.common.cancel}</button>
                  </div>
                </>
              )}

              {importStep === 2 && (
                <>
                  <div className={styles.message} style={{ marginBottom: "1rem" }}>
                    {t(dict, "leadsPage.importFoundRows", { count: String(csvRows.length), file: csvFile?.name ?? "" })}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "0.5rem 0.75rem", alignItems: "center", marginBottom: "1rem" }}>
                    {csvHeaders.map((header) => (
                      <span key={`row-${header}`} style={{ display: "contents" }}>
                        <span style={{ fontSize: "0.82rem", fontWeight: 500, textAlign: "right" }}>{header}</span>
                        <span style={{ textAlign: "center", color: "var(--muted)" }}>→</span>
                        <select
                          className={styles.columnMapSelect}
                          value={columnMapping[header] || "skip"}
                          onChange={(e) => setColumnMapping({ ...columnMapping, [header]: e.target.value })}
                          aria-label={`Map ${header} column`}
                        >
                          {CSV_COLUMNS.map(({ key, labelKey }) => (
                            <option key={key} value={key}>
                              {lp[labelKey]}
                            </option>
                          ))}
                        </select>
                      </span>
                    ))}
                  </div>
                  <div style={{ marginBottom: "1rem" }}>
                    <p style={{ fontSize: "0.82rem", color: "var(--muted)", marginBottom: "0.5rem" }}>{lp.importPreview}</p>
                    <div className={styles.csvPreview}>
                      <table>
                        <thead>
                          <tr>{csvHeaders.map((h) => <th key={h}>{h}</th>)}</tr>
                        </thead>
                        <tbody>
                          {csvRows.slice(0, 3).map((row, i) => (
                            <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={styles.btnSecondary} onClick={() => setImportStep(1)} type="button">← {lp.importBack}</button>
                    <button
                      className={styles.btnPrimary}
                      onClick={goToValidateStep}
                      type="button"
                      disabled={
                        !csvHeaders.some((h) => columnMapping[h] === "phone") ||
                        !csvHeaders.some((h) => columnMapping[h] === "firstName") ||
                        !csvHeaders.some((h) => columnMapping[h] === "lastName")
                      }
                    >
                      {lp.importContinue} →
                    </button>
                  </div>
                </>
              )}

              {importStep === 3 && (
                <>
                  <div style={{ marginBottom: "1rem" }}>
                    {importValidating || !importValidation ? (
                      <p style={{ textAlign: "center", fontSize: "0.88rem", color: "var(--muted)" }}>
                        {dict.common.loading}
                      </p>
                    ) : (
                      <>
                        <div className={styles.importStats}>
                          <div className={`${styles.importStat} ${styles.ok}`}>
                            <span className={styles.importStatValue}>{importValidation.total}</span>
                            <span className={styles.importStatLabel}>{lp.importTotalRows}</span>
                          </div>
                          <div className={`${styles.importStat} ${styles.ok}`}>
                            <span className={styles.importStatValue}>{importValidation.valid}</span>
                            <span className={styles.importStatLabel}>{lp.importValid}</span>
                          </div>
                          <div className={`${styles.importStat} ${styles.warn}`}>
                            <span className={styles.importStatValue}>{importValidation.duplicates}</span>
                            <span className={styles.importStatLabel}>{lp.importDuplicates}</span>
                          </div>
                          <div className={`${styles.importStat} ${styles.error}`}>
                            <span className={styles.importStatValue}>{importValidation.invalid}</span>
                            <span className={styles.importStatLabel}>{lp.importErrors}</span>
                          </div>
                        </div>
                        {importValidation.sampleErrors.length > 0 ? (
                          <ul style={{ margin: "0.75rem 0 0", paddingLeft: "1.1rem", fontSize: "0.82rem", color: "var(--muted)" }}>
                            {importValidation.sampleErrors.slice(0, 8).map((err) => (
                              <li key={err}>{err}</li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    )}
                    {importProgress > 0 ? (
                      <>
                        <div className={styles.progressBar}>
                          <div className={styles.progressFill} style={{ width: `${importProgress}%` }} />
                        </div>
                        <p style={{ textAlign: "center", fontSize: "0.88rem", color: "var(--muted)" }}>
                          {t(dict, "leadsPage.importProgress", { percent: String(Math.round(importProgress)) })}
                        </p>
                      </>
                    ) : null}
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={styles.btnSecondary} onClick={() => setImportStep(2)} type="button" disabled={importProgress > 0 || importValidating}>← {lp.importBack}</button>
                    <button
                      className={styles.btnPrimary}
                      onClick={runImport}
                      type="button"
                      disabled={importProgress > 0 || importValidating || !importValidation || importValidation.valid === 0}
                    >
                      {lp.importStartButton}
                    </button>
                  </div>
                </>
              )}

              {importStep === 4 && importResult && (
                <>
                  <div style={{ textAlign: "center", padding: "1.5rem 0" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "0.5rem" }}>✅</div>
                    <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.1rem" }}>{lp.importComplete}</h3>
                    <div className={styles.importStats} style={{ marginTop: "1rem" }}>
                      <div className={`${styles.importStat} ${styles.ok}`}>
                        <span className={styles.importStatValue}>{importResult.imported}</span>
                        <span className={styles.importStatLabel}>{lp.importImported}</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.warn}`}>
                        <span className={styles.importStatValue}>{importResult.duplicates}</span>
                        <span className={styles.importStatLabel}>{lp.importSkipped}</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.error}`}>
                        <span className={styles.importStatValue}>{importResult.errors}</span>
                        <span className={styles.importStatLabel}>{lp.importErrors}</span>
                      </div>
                    </div>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={styles.btnSecondary} onClick={resetImport} type="button">{dict.common.close}</button>
                    <button className={styles.btnPrimary} onClick={() => { resetImport(); setShowImport(false); }} type="button">{lp.importViewLeads}</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Add Lead Modal ─── */}
      {showAddForm && (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowAddForm(false)}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>+ {lp.addLeadTitle}</h2>
              <button className={styles.modalClose} onClick={() => setShowAddForm(false)} type="button">✕</button>
            </div>
            <div className={styles.modalBody}>
              {formError && <div className={`${styles.message} ${styles.error}`}>{formError}</div>}
              {formSuccess && <div className={`${styles.message} ${styles.success}`}>{formSuccess}</div>}
              <div className={styles.formGrid}>
                {[
                  { key: "firstName", label: lp.fieldFirstName, type: "text", required: true },
                  { key: "lastName", label: lp.fieldLastName, type: "text", required: true },
                  { key: "company", label: lp.fieldCompany, type: "text" },
                  { key: "phone", label: lp.fieldPhone, type: "tel", required: true },
                  { key: "email", label: lp.fieldEmail, type: "email" },
                  { key: "jobTitle", label: lp.fieldJobTitle, type: "text" },
                ].map(({ key, label, type }) => (
                  <div key={key} className={styles.formGroup}>
                    <label className={styles.formLabel}>{label}{key === "firstName" || key === "lastName" || key === "phone" ? " *" : ""}</label>
                    <input
                      type={type}
                      className={styles.formInput}
                      value={(formData as Record<string, string>)[key]}
                      onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                    />
                  </div>
                ))}
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>{lp.fieldStatus}</label>
                  <select className={styles.formSelect} value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>{lp.fieldPriority}</label>
                  <select className={styles.formSelect} value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })}>
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p === "low" ? lp.priorityLow : p === "normal" ? lp.priorityNormal : p === "high" ? lp.priorityHigh : lp.priorityUrgent}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.btnSecondary} onClick={() => setShowAddForm(false)} type="button">{dict.common.cancel}</button>
              <button className={styles.btnPrimary} onClick={() => void handleAddLead()} type="button">{lp.saveLead}</button>
            </div>
          </div>
        </div>
      )}

      {drawerLead ? (
        <div className={styles.drawerOverlay} onClick={(e) => e.target === e.currentTarget && setDrawerLead(null)}>
          <aside className={styles.drawer} role="dialog" aria-label={lp.actionView}>
            <div className={styles.drawerHeader}>
              <div>
                <h2 className={styles.drawerTitle}>{drawerLead.name}</h2>
                <p className={styles.drawerSub}>{drawerLead.company} · {drawerLead.phone}</p>
              </div>
              <button className={styles.modalClose} type="button" onClick={() => setDrawerLead(null)} aria-label={dict.common.close}>✕</button>
            </div>
            <div className={styles.drawerBody}>
              <div className={styles.drawerMeta}>
                <span className={`${styles.statusPill} ${styles[drawerLead.status] || ""}`}>{statusLabel(drawerLead.status)}</span>
                <span className={styles.drawerAttempts}>{lp.colAttempts}: {drawerLead.attempts}</span>
              </div>
              <h3 className={styles.drawerSectionTitle}>Timeline</h3>
              {drawerLoading ? (
                <p className={styles.drawerEmpty}>{dict.common.loading}</p>
              ) : drawerHistory.length === 0 ? (
                <p className={styles.drawerEmpty}>No calls, notes, callbacks, or sales yet.</p>
              ) : (
                <ul className={styles.drawerHistory}>
                  {drawerHistory.map((item) => (
                    <li key={item.id} className={styles.drawerHistoryItem}>
                      <div className={styles.drawerHistoryTop}>
                        <span>{new Date(item.date).toLocaleString()}</span>
                        <span className={styles.drawerHistoryKind}>{item.kind}</span>
                      </div>
                      <div className={styles.drawerHistoryDispo}>
                        {item.title}
                        {item.meta ? ` · ${item.meta}` : ""}
                      </div>
                      {item.detail ? <p className={styles.drawerHistoryNotes}>{item.detail}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
              <button className={styles.btnPrimary} type="button" onClick={() => router.push(`/app/agent?leadId=${encodeURIComponent(drawerLead.id)}`)}>{lp.actionCall}</button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
