"use client";

import { useState, useRef, useCallback } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "./leads.module.css";
import { DEMO_LEADS } from "@/demo/seed";
import type { DemoLead } from "@/demo/seed";

type Lead = DemoLead;

const STATUS_OPTIONS = ["new", "contacted", "qualified", "interested", "callback", "no_answer", "busy", "do_not_call"];
const PRIORITY_OPTIONS = ["low", "normal", "high", "urgent"];

// CSV column options for mapping
const CSV_COLUMNS = [
  { key: "skip", label: "(skip this column)" },
  { key: "firstName", label: "First Name" },
  { key: "lastName", label: "Last Name" },
  { key: "company", label: "Company" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "jobTitle", label: "Job Title" },
  { key: "city", label: "City" },
  { key: "region", label: "Region" },
  { key: "country", label: "Country" },
  { key: "source", label: "Source" },
];

type ImportStep = 1 | 2 | 3 | 4;

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("33") && digits.length === 11) return "+" + digits;
  if (digits.startsWith("0") && digits.length === 10) return "+33" + digits.slice(1);
  return phone.startsWith("+") ? phone : "+" + digits;
}

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.trim().split("\n");
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseRow(lines[0]);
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

export default function LeadsPage() {
  const { locale, dict, role } = getAppContext();
  const [leads] = useState<Lead[]>(DEMO_LEADS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showImport, setShowImport] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState<LeadFormData>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Import wizard state
  const [importStep, setImportStep] = useState<ImportStep>(1);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<{ imported: number; duplicates: number; errors: number } | null>(null);

  const filteredLeads = leads.filter((l) => {
    if (search && ![l.name, l.company, l.phone].some((v) => v.toLowerCase().includes(search.toLowerCase()))) return false;
    if (statusFilter && l.status !== statusFilter) return false;
    return true;
  });

  const totalPages = Math.ceil(filteredLeads.length / 20);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const { headers, rows } = parseCSV(text);
      setCsvHeaders(headers);
      setCsvRows(rows);
      // Auto-detect column mapping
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
        const { headers, rows } = parseCSV(text);
        setCsvHeaders(headers);
        setCsvRows(rows);
        setCsvFile(file);
        setImportStep(2);
      };
      reader.readAsText(file);
    }
  }, []);

  const simulateImport = () => {
    setImportStep(3);
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15 + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          setImportResult({ imported: csvRows.length - Math.floor(csvRows.length * 0.1), duplicates: Math.floor(csvRows.length * 0.05), errors: Math.floor(csvRows.length * 0.05) });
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
    setCsvHeaders([]);
    setCsvRows([]);
    setColumnMapping({});
    setImportProgress(0);
    setImportResult(null);
  };

  const handleAddLead = () => {
    setFormError("");
    if (!formData.firstName || !formData.lastName || !formData.phone) {
      setFormError("First name, last name, and phone are required.");
      return;
    }
    // In real app: POST /leads
    setFormSuccess(`Lead "${formData.firstName} ${formData.lastName}" created successfully.`);
    setFormData(EMPTY_FORM);
    setTimeout(() => setFormSuccess(""), 3000);
  };

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/leads">
      <div className={styles.container}>
        {/* Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <div className={styles.searchBox}>
              <span>🔍</span>
              <input
                type="search"
                placeholder="Search leads..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search leads"
              />
            </div>
            <select
              className={styles.filterSelect}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s.replace("_", " ")}</option>
              ))}
            </select>
          </div>
          <div className={styles.toolbarRight}>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setShowImport(true)} type="button">
              📥 Import CSV
            </button>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setShowAddForm(true)} type="button">
              + Add Lead
            </button>
          </div>
        </div>

        {/* Bulk Actions */}
        {selected.size > 0 && (
          <div className={styles.bulkBar}>
            <span className={styles.bulkBarText}>{selected.size} selected</span>
            <button className={`${styles.btn} ${styles.btnSmall} ${styles.btnSecondary}`} type="button">
              Assign to Agent
            </button>
            <button className={`${styles.btn} ${styles.btnSmall} ${styles.btnSecondary}`} type="button">
              Add Tag
            </button>
            <button className={`${styles.btn} ${styles.btnSmall} ${styles.btnSecondary}`} type="button">
              Change Status
            </button>
            <button className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`} type="button">
              Suppress Selected
            </button>
            <button className={`${styles.btn} ${styles.btnSmall}`} style={{ marginLeft: "auto" }} onClick={() => setSelected(new Set())} type="button">
              Clear
            </button>
          </div>
        )}

        {/* Stats Row */}
        <div className={styles.statsRow}>
          {[
            { label: "Total Leads", value: leads.length },
            { label: "New", value: leads.filter((l) => l.status === "new").length },
            { label: "Contacted", value: leads.filter((l) => l.status === "contacted").length },
            { label: "Interested", value: leads.filter((l) => l.status === "interested").length },
            { label: "Callbacks", value: leads.filter((l) => l.status === "callback").length },
          ].map(({ label, value }) => (
            <div key={label} className={styles.statBox}>
              <span className={styles.statValue}>{value}</span>
              <span className={styles.statLabel}>{label}</span>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th><input type="checkbox" className={styles.tableCheckbox} checked={selected.size === filteredLeads.length && filteredLeads.length > 0} onChange={toggleSelectAll} aria-label="Select all" /></th>
                <th>Name</th>
                <th>Company</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Attempts</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.map((lead) => (
                <tr key={lead.id}>
                  <td><input type="checkbox" className={styles.tableCheckbox} checked={selected.has(lead.id)} onChange={() => toggleSelect(lead.id)} aria-label={`Select ${lead.name}`} /></td>
                  <td>
                    <span className={styles.leadName}>{lead.name}</span>
                  </td>
                  <td>
                    <span style={{ color: "var(--muted)", fontSize: "0.88rem" }}>{lead.company}</span>
                  </td>
                  <td>
                    <span className={styles.phoneCell}>{lead.phone}</span>
                  </td>
                  <td>
                    <span className={`${styles.statusPill} ${styles[lead.status] || ""}`}>
                      {lead.status}
                    </span>
                  </td>
                  <td>
                    <span className={`${styles.priorityPill} ${lead.attempts > 2 ? styles.high : styles.normal}`}>
                      {lead.attempts > 2 ? "high" : "normal"}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", color: "var(--muted)" }}>{lead.attempts}</td>
                  <td>
                    <div className={styles.actionsCell}>
                      <button className={styles.actionBtn} title="View" type="button">👁</button>
                      <button className={styles.actionBtn} title="Edit" type="button">✏️</button>
                      <button className={styles.actionBtn} title="Call" type="button">📞</button>
                      <button className={`${styles.actionBtn} ${styles.danger}`} title="Delete" type="button">🗑</button>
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
            Showing {filteredLeads.length} of {leads.length} leads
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
              <h2 className={styles.modalTitle}>📥 Bulk Import Leads (CSV)</h2>
              <button className={styles.modalClose} onClick={resetImport} type="button">✕</button>
            </div>
            <div className={styles.modalBody}>
              {/* Wizard Steps */}
              <div className={styles.wizardSteps}>
                {["Upload", "Map Columns", "Validate", "Import"].map((label, idx) => {
                  const step = (idx + 1) as ImportStep;
                  const isDone = importStep > step;
                  const isActive = importStep === step;
                  return (
                    <>
                      <div key={step} className={`${styles.wizardStep} ${isActive ? styles.active : ""} ${isDone ? styles.done : ""}`}>
                        <span className={styles.wizardStepNum}>{isDone ? "✓" : step}</span>
                        <span>{label}</span>
                      </div>
                      {idx < 3 && <div key={`conn-${idx}`} className={styles.wizardConnector} />}
                    </>
                  );
                })}
              </div>

              {/* Step 1: Upload */}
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
                    <p className={styles.uploadText}>Drop your CSV file here or click to browse</p>
                    <p className={styles.uploadSubtext}>Supported format: .csv (max 50,000 rows)</p>
                  </div>
                  <div className={styles.message} style={{ marginTop: "1rem", flexDirection: "column", alignItems: "flex-start" }}>
                    <p style={{ fontWeight: 600, margin: "0 0 0.25rem" }}>Required columns:</p>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
                      First Name, Last Name, Phone<br/>
                      Optional: Company, Email, Job Title, City, Region
                    </p>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={resetImport} type="button">Cancel</button>
                  </div>
                </>
              )}

              {/* Step 2: Column Mapping */}
              {importStep === 2 && (
                <>
                  <div className={styles.message} style={{ marginBottom: "1rem" }}>
                    Found {csvRows.length} rows in <strong>{csvFile?.name}</strong>. Map each column to a lead field.
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "0.5rem 0.75rem", alignItems: "center", marginBottom: "1rem" }}>
                    {csvHeaders.map((header) => (
                      <>
                        <span key={`lbl-${header}`} style={{ fontSize: "0.82rem", fontWeight: 500, textAlign: "right" }}>{header}</span>
                        <span key={`arr-${header}`} style={{ textAlign: "center", color: "var(--muted)" }}>→</span>
                        <select
                          key={`sel-${header}`}
                          className={styles.columnMapSelect}
                          value={columnMapping[header] || "skip"}
                          onChange={(e) => setColumnMapping({ ...columnMapping, [header]: e.target.value })}
                          aria-label={`Map ${header} column`}
                        >
                          {CSV_COLUMNS.map(({ key, label }) => (
                            <option key={key} value={key}>{label}</option>
                          ))}
                        </select>
                      </>
                    ))}
                  </div>
                  <div style={{ marginBottom: "1rem" }}>
                    <p style={{ fontSize: "0.82rem", color: "var(--muted)", marginBottom: "0.5rem" }}>Preview (first 3 rows):</p>
                    <div className={styles.csvPreview}>
                      <table>
                        <thead>
                          <tr>
                            {csvHeaders.map((h) => <th key={h}>{h}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {csvRows.slice(0, 3).map((row, i) => (
                            <tr key={i}>
                              {row.map((cell, j) => <td key={j}>{cell}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setImportStep(1)} type="button">← Back</button>
                    <button
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      onClick={() => setImportStep(3)}
                      type="button"
                      disabled={!csvHeaders.some((h) => columnMapping[h] === "phone") || !csvHeaders.some((h) => columnMapping[h] === "firstName")}
                    >
                      Continue →
                    </button>
                  </div>
                </>
              )}

              {/* Step 3: Validate & Import */}
              {importStep === 3 && (
                <>
                  <div style={{ marginBottom: "1rem" }}>
                    <div className={styles.importStats}>
                      <div className={`${styles.importStat} ${styles.ok}`}>
                        <span className={styles.importStatValue}>{csvRows.length}</span>
                        <span className={styles.importStatLabel}>Total Rows</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.ok}`}>
                        <span className={styles.importStatValue}>{Math.floor(csvRows.length * 0.85)}</span>
                        <span className={styles.importStatLabel}>Valid</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.warn}`}>
                        <span className={styles.importStatValue}>{Math.floor(csvRows.length * 0.05)}</span>
                        <span className={styles.importStatLabel}>Duplicates</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.error}`}>
                        <span className={styles.importStatValue}>{Math.floor(csvRows.length * 0.05)}</span>
                        <span className={styles.importStatLabel}>Errors</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.warn}`}>
                        <span className={styles.importStatValue}>{Math.floor(csvRows.length * 0.05)}</span>
                        <span className={styles.importStatLabel}>Missing Consent</span>
                      </div>
                    </div>
                    <div className={styles.progressBar}>
                      <div className={styles.progressFill} style={{ width: `${importProgress}%` }} />
                    </div>
                    <p style={{ textAlign: "center", fontSize: "0.88rem", color: "var(--muted)" }}>
                      Importing... {Math.round(importProgress)}%
                    </p>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setImportStep(2)} type="button" disabled={importProgress > 0}>← Back</button>
                    <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={simulateImport} type="button" disabled={importProgress > 0}>
                      Start Import
                    </button>
                  </div>
                </>
              )}

              {/* Step 4: Results */}
              {importStep === 4 && importResult && (
                <>
                  <div style={{ textAlign: "center", padding: "1.5rem 0" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "0.5rem" }}>✅</div>
                    <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.1rem" }}>Import Complete!</h3>
                    <div className={styles.importStats} style={{ marginTop: "1rem" }}>
                      <div className={`${styles.importStat} ${styles.ok}`}>
                        <span className={styles.importStatValue}>{importResult.imported}</span>
                        <span className={styles.importStatLabel}>Imported</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.warn}`}>
                        <span className={styles.importStatValue}>{importResult.duplicates}</span>
                        <span className={styles.importStatLabel}>Skipped (Duplicates)</span>
                      </div>
                      <div className={`${styles.importStat} ${styles.error}`}>
                        <span className={styles.importStatValue}>{importResult.errors}</span>
                        <span className={styles.importStatLabel}>Errors</span>
                      </div>
                    </div>
                  </div>
                  <div className={styles.modalFooter}>
                    <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={resetImport} type="button">Close</button>
                    <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => { resetImport(); setShowImport(false); }} type="button">View Leads</button>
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
              <h2 className={styles.modalTitle}>+ Add New Lead</h2>
              <button className={styles.modalClose} onClick={() => setShowAddForm(false)} type="button">✕</button>
            </div>
            <div className={styles.modalBody}>
              {formError && <div className={`${styles.message} ${styles.error}`}>{formError}</div>}
              {formSuccess && <div className={`${styles.message} ${styles.success}`}>{formSuccess}</div>}
              <div className={styles.formGrid}>
                {[
                  { key: "firstName", label: "First Name *", type: "text", required: true },
                  { key: "lastName", label: "Last Name *", type: "text", required: true },
                  { key: "company", label: "Company", type: "text" },
                  { key: "phone", label: "Phone *", type: "tel", required: true },
                  { key: "email", label: "Email", type: "email" },
                  { key: "jobTitle", label: "Job Title", type: "text" },
                ].map(({ key, label, type }) => (
                  <div key={key} className={styles.formGroup}>
                    <label className={styles.formLabel}>{label}</label>
                    <input
                      type={type}
                      className={styles.formInput}
                      value={(formData as any)[key]}
                      onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                      placeholder={`Enter ${label.toLowerCase().replace(" *", "")}`}
                    />
                  </div>
                ))}
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Status</label>
                  <select className={styles.formSelect} value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Priority</label>
                  <select className={styles.formSelect} value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })}>
                    {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setShowAddForm(false)} type="button">Cancel</button>
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleAddLead} type="button">Save Lead</button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
