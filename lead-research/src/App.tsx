import { useCallback, useEffect, useMemo, useState } from "react";

type Lead = Record<string, unknown> & {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phoneNormalized: string | null;
  phoneValid: boolean | null;
  email: string | null;
  address: string | null;
  postalCode: string | null;
  commune: string | null;
  departmentCode: string | null;
  departmentName: string | null;
  region: string | null;
  serviceZone: string | null;
  homeownerStatus: string;
  residenceStatus: string;
  consentStatus: string;
  qualificationStatus: string;
  contactabilityStatus: string;
  leadScore: number | null;
  foundAt: string | null;
  researchNotes: string | null;
};

type Dash = {
  total: number;
  withPhone?: number;
  callQueue?: number;
  needsReview: number;
};

type SearchSettings = {
  departmentCode: string;
  perCommuneLimit: number;
  delayMs: number;
  geocodeAddresses: boolean;
};

const defaultSettings: SearchSettings = {
  departmentCode: "69",
  perCommuneLimit: 15,
  delayMs: 250,
  geocodeAddresses: true,
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const json = await res.json();
  if (!res.ok) {
    throw Object.assign(new Error(json.message || json.error || "API error"), { json, status: res.status });
  }
  return json as T;
}

function pill(status: string) {
  if (["READY_FOR_EXPORT", "VALID", "CALLABLE", "VERIFIED_OWNER", "VERIFIED_OWNER_OCCUPIER", "PRIMARY_RESIDENCE"].includes(status))
    return "pill ok";
  if (["REJECTED", "NOT_CALLABLE", "TENANT", "DUPLICATE"].includes(status)) return "pill bad";
  if (["NEEDS_REVIEW", "UNKNOWN"].includes(status)) return "pill warn";
  return "pill";
}

type View = "all" | "phone" | "ready";

export function App() {
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [dash, setDash] = useState<Dash | null>(null);
  const [zones, setZones] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Lead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [panel, setPanel] = useState<"none" | "search" | "import" | "options">("none");
  const [dept, setDept] = useState("69");
  const [searchQ, setSearchQ] = useState("");
  const [settings, setSettings] = useState<SearchSettings>(defaultSettings);
  const [progress, setProgress] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const [csvText, setCsvText] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importColumns, setImportColumns] = useState<string[]>([]);

  const query = useMemo(() => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (deptFilter) q.set("departmentCode", deptFilter);
    if (zoneFilter) q.set("serviceZone", zoneFilter);
    if (view === "phone" || view === "ready") q.set("hasPhone", "1");
    if (view === "ready") {
      q.set("neverExported", "1");
      q.set("qualificationStatus", "READY_FOR_EXPORT");
    }
    q.set("sort", "zone");
    q.set("pageSize", "200");
    return q.toString();
  }, [search, deptFilter, zoneFilter, view]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [list, d, z] = await Promise.all([
        api<{ data: Lead[]; total: number }>(`/api/leads?${query}`),
        api<Dash>("/api/dashboard"),
        api<{ serviceZonesInDb: string[] }>("/api/meta/zones"),
      ]);
      setLeads(list.data);
      setTotal(list.total);
      setDash(d);
      setZones(z.serviceZonesInDb ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    }
  }, [query]);

  const loadSettings = async () => {
    const res = await api<{ settings: SearchSettings }>("/api/settings/search");
    setSettings({
      departmentCode: res.settings.departmentCode || "69",
      perCommuneLimit: res.settings.perCommuneLimit ?? 15,
      delayMs: res.settings.delayMs ?? 250,
      geocodeAddresses: res.settings.geocodeAddresses !== false,
    });
    setDept(res.settings.departmentCode || "69");
  };

  const pollRuns = useCallback(async () => {
    try {
      const res = await api<{
        data: Array<{
          id: string;
          status: string;
          progress_json: string | null;
          found_count?: number;
          created_count?: number;
        }>;
      }>("/api/discover/runs");
      const running = res.data.find((r) => r.status === "running");
      if (running) {
        setActiveRunId(running.id);
        const p = running.progress_json ? JSON.parse(running.progress_json) : {};
        if (p.status === "loading_dvf") {
          setProgress("Downloading / loading property file (first time can take a minute)…");
        } else if (p.status === "focused") {
          setProgress(`${p.communeName ?? "Focusing…"}${p.focusQuery ? ` · « ${p.focusQuery} »` : ""}`);
        } else {
          setProgress(
            `${p.percent ?? 0}% · ${p.communeName ?? "…"} (${p.communeIndex ?? 0}/${p.communeTotal ?? "?"}) · ${running.found_count ?? 0} addresses${
              p.focusQuery ? ` · « ${p.focusQuery} »` : ""
            }`,
          );
        }
        return;
      }
      if (activeRunId) {
        const mine = res.data.find((r) => r.id === activeRunId);
        if (mine?.status === "done") {
          setProgress("Done — whole department searched.");
          setMsg(`Search finished. Found ${mine.found_count ?? 0}, added ${mine.created_count ?? 0}.`);
          setActiveRunId(null);
          await load();
        } else if (mine && (mine.status === "interrupted" || mine.status === "cancelled")) {
          setProgress(`Stopped (${mine.status}). You can resume.`);
          setActiveRunId(null);
        }
      }
    } catch {
      /* ignore */
    }
  }, [activeRunId, load]);

  useEffect(() => {
    void load();
    void loadSettings();
  }, [load]);

  useEffect(() => {
    const t = window.setInterval(() => void pollRuns(), 2500);
    return () => window.clearInterval(t);
  }, [pollRuns]);

  const openDetail = async (id: string) => {
    setSelectedId(id);
    const res = await api<{ data: Lead }>(`/api/leads/${id}`);
    setDetail(res.data);
  };

  const patch = async (field: string, value: string) => {
    if (!selectedId) return;
    await api(`/api/leads/${selectedId}`, { method: "PATCH", body: JSON.stringify({ [field]: value }) });
    await openDetail(selectedId);
    await load();
  };

  const review = async (decision: "APPROVE" | "REJECT" | "NEEDS_REVIEW") => {
    if (!selectedId) return;
    setBusy(true);
    try {
      const reason = decision === "REJECT" ? window.prompt("Why reject?") || "manual" : undefined;
      await api(`/api/leads/${selectedId}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, reason }),
      });
      await load();
      await openDetail(selectedId);
    } catch (e: unknown) {
      const err = e as { message?: string; json?: { message?: string; blockers?: string[] } };
      setError(err.json?.message || err.message || "Review failed");
    } finally {
      setBusy(false);
    }
  };

  const startSearch = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/settings/search", {
        method: "PUT",
        body: JSON.stringify({ ...settings, departmentCode: dept, mode: "people", untilComplete: true }),
      });
      const res = await api<{ runId: string; warning: string }>("/api/discover", {
        method: "POST",
        body: JSON.stringify({
          mode: "people",
          departmentCode: dept,
          q: searchQ.trim() || undefined,
        }),
      });
      setActiveRunId(res.runId);
      setProgress("Starting…");
      setMsg(
        searchQ.trim()
          ? `Searching « ${searchQ.trim()} » — more results in matching cities. Addresses only (no phones). Stop anytime.`
          : "Whole department search. Tip: type a city or postal code next time to dig deeper. Stop anytime.",
      );
      setView("all");
      setPanel("none");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  };

  const resumeSearch = async () => {
    const runs = await api<{ data: Array<{ id: string; status: string }> }>("/api/discover/runs");
    const r = runs.data.find((x) => x.status === "interrupted");
    if (!r) {
      setMsg("Nothing to resume.");
      return;
    }
    await api("/api/discover/resume", { method: "POST", body: JSON.stringify({ runId: r.id }) });
    setActiveRunId(r.id);
    setMsg("Resumed.");
  };

  const stopSearch = async () => {
    const id = activeRunId;
    if (!id) {
      const runs = await api<{ data: Array<{ id: string; status: string }> }>("/api/discover/runs");
      const running = runs.data.find((x) => x.status === "running");
      if (!running) return;
      await api("/api/discover/cancel", { method: "POST", body: JSON.stringify({ runId: running.id }) });
    } else {
      await api("/api/discover/cancel", { method: "POST", body: JSON.stringify({ runId: id }) });
    }
    setMsg("Search stopped.");
    setProgress(null);
    setActiveRunId(null);
    await pollRuns();
  };

  const previewImport = async () => {
    const res = await api<{ columns: string[]; suggestedMapping: Record<string, string> }>(
      "/api/import/preview",
      { method: "POST", body: JSON.stringify({ csv: csvText }) },
    );
    setImportColumns(res.columns);
    setMapping(res.suggestedMapping);
  };

  const commitImport = async () => {
    setBusy(true);
    try {
      const res = await api<{ result: Record<string, unknown> }>("/api/import/commit", {
        method: "POST",
        body: JSON.stringify({
          csv: csvText,
          mapping,
          sourceType: "CSV",
          sourceProvider: "import",
          requirePhone: true,
        }),
      });
      setMsg(`Import: ${JSON.stringify(res.result)}`);
      setPanel("none");
      setView("phone");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  const exportReady = async () => {
    setBusy(true);
    try {
      const res = await api<{ csv: string; count: number; batchId: string }>("/api/export", {
        method: "POST",
        body: JSON.stringify({ preset: "call_center", format: "csv", onlyReady: true, requirePhone: true }),
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([res.csv], { type: "text/csv;charset=utf-8" }));
      a.download = `leads-${res.batchId.slice(0, 8)}.csv`;
      a.click();
      setMsg(`Exported ${res.count} leads with phone.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  };

  const saveOptions = async () => {
    setBusy(true);
    try {
      await api("/api/settings/search", {
        method: "PUT",
        body: JSON.stringify({ ...settings, departmentCode: dept, mode: "people", untilComplete: true }),
      });
      setMsg("Options saved.");
      setPanel("none");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "a" || e.key === "A") void review("APPROVE");
      if (e.key === "r" || e.key === "R") void review("REJECT");
      if (e.key === "m" || e.key === "M") void review("NEEDS_REVIEW");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="app">
      <header className="topbar">
        <h1>Lead Research</h1>
        <span className="badge">Local</span>
        {dash && (
          <div className="stats">
            <span className="stat">All {dash.total}</span>
            <span className="stat">With phone {dash.withPhone ?? 0}</span>
            <span className="stat">To call {dash.callQueue ?? 0}</span>
            <span className="stat">Review {dash.needsReview}</span>
          </div>
        )}
      </header>

      <div className="toolbar">
        <button className="btn primary" type="button" onClick={() => setPanel("search")}>
          1. Search
        </button>
        <button className="btn" type="button" onClick={() => setPanel("import")}>
          2. Import phones (CSV)
        </button>
        <button className="btn" type="button" disabled={busy} onClick={() => void exportReady()}>
          3. Export
        </button>
        <button className="btn" type="button" onClick={() => { setPanel("options"); void loadSettings(); }}>
          Options
        </button>
        <button className="btn" type="button" onClick={() => void load()}>
          Refresh
        </button>
        {activeRunId ? (
          <button className="btn danger" type="button" onClick={() => void stopSearch()}>
            Stop search
          </button>
        ) : null}
        {progress && <span className="help">Search: {progress}</span>}
        {msg && <span className="help">{msg}</span>}
        {error && <span style={{ color: "var(--danger)" }}>{error}</span>}
      </div>

      <div className="filters">
        <button className={view === "all" ? "btn primary" : "btn"} type="button" onClick={() => setView("all")}>
          All
        </button>
        <button className={view === "phone" ? "btn primary" : "btn"} type="button" onClick={() => setView("phone")}>
          With phone
        </button>
        <button className={view === "ready" ? "btn primary" : "btn"} type="button" onClick={() => setView("ready")}>
          Ready to export
        </button>
        <input
          placeholder="Search name / phone / city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <input
          placeholder="Dept"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          style={{ width: 70 }}
        />
        <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)}>
          <option value="">All zones</option>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        <span className="help">{total} shown</span>
      </div>

      <div className="main">
        <div className="table-wrap">
          {leads.length === 0 ? (
            <div className="empty">
              No rows here. Use <strong>1. Search</strong> (addresses by department) or{" "}
              <strong>2. Import CSV</strong> (people with phones for calling).
            </div>
          ) : (
            <table className="sheet">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Address</th>
                  <th>City</th>
                  <th>Zone</th>
                  <th>Owner?</th>
                  <th>Home?</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr
                    key={l.id}
                    className={selectedId === l.id ? "selected" : ""}
                    onClick={() => void openDetail(l.id)}
                  >
                    <td>{l.fullName || `${l.firstName} ${l.lastName}`}</td>
                    <td>{l.phoneNormalized || "—"}</td>
                    <td>{l.address || "—"}</td>
                    <td>{l.commune || "—"}</td>
                    <td>{l.serviceZone || l.departmentCode || "—"}</td>
                    <td>
                      <span className={pill(l.homeownerStatus)}>{l.homeownerStatus}</span>
                    </td>
                    <td>
                      <span className={pill(l.residenceStatus)}>{l.residenceStatus}</span>
                    </td>
                    <td>
                      <span className={pill(l.qualificationStatus)}>{l.qualificationStatus}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <aside className="detail">
          {!detail ? (
            <p className="help">Click a row. Shortcuts: A approve · R reject · M review</p>
          ) : (
            <>
              <h2>{detail.fullName}</h2>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                <button className="btn primary" type="button" disabled={busy} onClick={() => void review("APPROVE")}>
                  Approve
                </button>
                <button className="btn danger" type="button" disabled={busy} onClick={() => void review("REJECT")}>
                  Reject
                </button>
                <button className="btn" type="button" disabled={busy} onClick={() => void review("NEEDS_REVIEW")}>
                  Needs review
                </button>
              </div>
              <section>
                <strong>Contact</strong>
                <div className="kv">
                  <span>Phone</span>
                  <span>{detail.phoneNormalized || "—"}</span>
                  <span>Email</span>
                  <span>{detail.email || "—"}</span>
                  <span>Address</span>
                  <span>{detail.address || "—"}</span>
                  <span>Zone</span>
                  <span>{detail.serviceZone || "—"}</span>
                  <span>Region</span>
                  <span>{detail.region || "—"}</span>
                </div>
              </section>
              <section>
                <strong>Set manually</strong>
                <div className="kv">
                  <span>Owner</span>
                  <select
                    value={detail.homeownerStatus}
                    onChange={(e) => void patch("homeownerStatus", e.target.value)}
                  >
                    {["UNKNOWN", "VERIFIED_OWNER", "VERIFIED_OWNER_OCCUPIER", "TENANT", "NOT_OWNER"].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <span>Residence</span>
                  <select
                    value={detail.residenceStatus}
                    onChange={(e) => void patch("residenceStatus", e.target.value)}
                  >
                    {["UNKNOWN", "PRIMARY_RESIDENCE", "SECONDARY_RESIDENCE", "RENTED_OUT"].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <span>Consent</span>
                  <select
                    value={detail.consentStatus}
                    onChange={(e) => void patch("consentStatus", e.target.value)}
                  >
                    {["UNKNOWN", "VALID", "NOT_PROVIDED", "WITHDRAWN"].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </section>
              {detail.researchNotes && (
                <section>
                  <strong>Notes</strong>
                  <p className="help">{detail.researchNotes}</p>
                </section>
              )}
            </>
          )}
        </aside>
      </div>

      {panel === "search" && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>1. Search</h2>
            <p className="help">
              Type what you want like Google — city, postal code, street, or « maison » / « appartement ».
              Matching places get a deeper search. Still addresses only (no phones in open data).
            </p>
            <label className="search-label">
              What to search
              <input
                className="search-box"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="e.g. Villeurbanne, 69003, rue de la République, maisons Lyon…"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") void startSearch();
                }}
              />
            </label>
            <div className="chip-row">
              {["Villeurbanne", "69003", "Lyon", "maisons", "appartements", "Brindas"].map((chip) => (
                <button
                  key={chip}
                  className="chip"
                  type="button"
                  onClick={() => setSearchQ((prev) => (prev ? `${prev} ${chip}` : chip))}
                >
                  {chip}
                </button>
              ))}
            </div>
            <label>
              Department
              <input value={dept} onChange={(e) => setDept(e.target.value)} style={{ width: 100 }} />
            </label>
            {progress && <p className="help">Live: {progress}</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <button className="btn primary" type="button" disabled={busy} onClick={() => void startSearch()}>
                {searchQ.trim() ? "Search this" : "Search whole department"}
              </button>
              <button className="btn" type="button" onClick={() => void resumeSearch()}>
                Resume
              </button>
              <button className="btn danger" type="button" onClick={() => void stopSearch()}>
                Stop search
              </button>
              <button className="btn" type="button" onClick={() => setPanel("none")}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {panel === "import" && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>2. Import people CSV</h2>
            <p className="help">
              Best for calling: paste a list with phone numbers. Rows without a valid phone are skipped.
            </p>
            <textarea
              rows={10}
              style={{ width: "100%" }}
              placeholder={"first_name,last_name,phone,postal_code,commune\nMarie,Dupont,0612345678,69001,Lyon"}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn" type="button" onClick={() => void previewImport()}>
                Preview columns
              </button>
              <button
                className="btn primary"
                type="button"
                disabled={busy || !importColumns.length}
                onClick={() => void commitImport()}
              >
                Import
              </button>
              <button className="btn" type="button" onClick={() => setPanel("none")}>
                Close
              </button>
            </div>
            {importColumns.length > 0 && (
              <div style={{ marginTop: 12 }}>
                {importColumns.map((col) => (
                  <div key={col} style={{ display: "flex", gap: 8, marginTop: 4 }}>
                    <code style={{ minWidth: 120 }}>{col}</code>
                    <select
                      value={mapping[col] ?? ""}
                      onChange={(e) => setMapping({ ...mapping, [col]: e.target.value })}
                    >
                      <option value="">ignore</option>
                      {[
                        "firstName",
                        "lastName",
                        "phoneRaw",
                        "email",
                        "address",
                        "postalCode",
                        "commune",
                        "consentStatus",
                        "homeownerStatus",
                      ].map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {panel === "options" && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Options</h2>
            <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
              <label>
                Default department
                <input
                  value={dept}
                  onChange={(e) => {
                    setDept(e.target.value);
                    setSettings({ ...settings, departmentCode: e.target.value });
                  }}
                  style={{ width: 100 }}
                />
              </label>
              <label>
                Max results per city
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={settings.perCommuneLimit}
                  onChange={(e) =>
                    setSettings({ ...settings, perCommuneLimit: Number(e.target.value) || 15 })
                  }
                  style={{ width: 100 }}
                />
              </label>
              <label>
                Pause between cities (ms)
                <input
                  type="number"
                  min={50}
                  max={5000}
                  value={settings.delayMs}
                  onChange={(e) => setSettings({ ...settings, delayMs: Number(e.target.value) || 250 })}
                  style={{ width: 100 }}
                />
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={settings.geocodeAddresses}
                  onChange={(e) => setSettings({ ...settings, geocodeAddresses: e.target.checked })}
                />
                Clean addresses (BAN)
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="btn primary" type="button" disabled={busy} onClick={() => void saveOptions()}>
                Save
              </button>
              <button className="btn" type="button" onClick={() => setPanel("none")}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
