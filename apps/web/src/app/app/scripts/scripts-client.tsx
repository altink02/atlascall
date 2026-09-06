"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { ModuleInfo } from "@/components/module-info";
import styles from "./scripts.module.css";
import type { AuthMode } from "@/auth/session-config";
import type { Dictionary } from "@/i18n/types";
import {
  DEFAULT_SCRIPTA,
  SCRIPT_VARIABLES,
  type ScriptaAttachment,
  type ScriptaDoc,
  getActiveScripta,
  readFileAsAttachment,
  readScriptaStore,
  sectionsFromText,
  writeScriptaStore,
} from "@/lib/scripta";

const CATEGORIES = ["Sales", "Support", "Survey", "Appointment", "Follow-up", "General"];

type Props = { dict: Dictionary; authMode: AuthMode };

function emptyForm() {
  return {
    name: "",
    description: "",
    category: "Sales",
    bodyText: "",
    notes: "",
    published: false,
  };
}

export function ScriptsClient({ dict, authMode }: Props) {
  const sp = dict.scriptsPage;
  const mi = dict.moduleInfo;
  const [scripts, setScripts] = useState<ScriptaDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [form, setForm] = useState(emptyForm());
  const [attachments, setAttachments] = useState<ScriptaAttachment[]>([]);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadScripts = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError(null);
    if (authMode === "real") {
      try {
        const res = await fetch("/api/proxy/scripts");
        if (!res.ok) throw new Error("Failed to load");
        const json = await res.json();
        const list = (json.data ?? []) as ScriptaDoc[];
        setScripts(list);
        // LIVE: API is SoT — never mirror into localStorage (avoids demo bleed).
        setLoading(false);
        return;
      } catch {
        setScripts([]);
        setError(sp.loadError ?? "Failed to load scripts from API. Demo/local scripts are disabled in LIVE.");
        setLoading(false);
        return;
      }
    }
    const stored = readScriptaStore();
    setScripts(stored.length ? stored : [DEFAULT_SCRIPTA]);
    setLoading(false);
  }, [authMode, sp.loadError]);

  useEffect(() => {
    loadScripts();
  }, [loadScripts]);

  const selected = scripts.find((s) => s.id === selectedId) ?? null;

  const filtered = scripts.filter((s) => {
    const q = search.toLowerCase();
    const matchQ =
      s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    const matchCat = categoryFilter === "all" || s.category === categoryFilter;
    return matchQ && matchCat;
  });

  function startCreate() {
    setIsCreating(true);
    setSelectedId(null);
    setForm(emptyForm());
    setAttachments([]);
  }

  function startEdit(doc: ScriptaDoc) {
    setIsCreating(false);
    setSelectedId(doc.id);
    setForm({
      name: doc.name,
      description: doc.description,
      category: doc.category,
      bodyText: doc.bodyText || doc.sections.map((s) => `## ${s.title}\n${s.content}`).join("\n\n"),
      notes: doc.notes,
      published: doc.published,
    });
    setAttachments(doc.attachments ?? []);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;
    const next: ScriptaAttachment[] = [];
    for (const file of Array.from(files)) {
      next.push(await readFileAsAttachment(file));
    }
    setAttachments((prev) => [...prev, ...next]);
    e.target.value = "";
  }

  function insertVariable(key: string) {
    setForm((prev) => ({ ...prev, bodyText: `${prev.bodyText}{{${key}}}` }));
  }

  async function handleSave() {
    if (!form.name.trim()) return;
    setStatus("saving");
    setError(null);

    const sections = sectionsFromText(form.bodyText, "Script");
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      bodyText: form.bodyText,
      notes: form.notes,
      sections,
      attachments,
      published: form.published,
    };

    if (authMode === "real") {
      try {
        const url = selected && !isCreating ? `/api/proxy/scripts/${selected.id}` : "/api/proxy/scripts";
        const method = selected && !isCreating ? "PATCH" : "POST";
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "Save failed");
        await loadScripts({ silent: true });
        setStatus("saved");
        setIsCreating(false);
        setSelectedId(json.data?.id ?? null);
        setTimeout(() => setStatus("idle"), 1200);
        return;
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : (sp.saveError ?? "Save failed"));
        return;
      }
    }

    const now = new Date().toISOString();
    if (selected && !isCreating) {
      const updated: ScriptaDoc = {
        ...selected,
        ...payload,
        versionNum: selected.versionNum + 1,
        version: `${selected.versionNum + 1}.0`,
        updatedAt: now,
      };
      const next = scripts.map((s) => (s.id === selected.id ? updated : s));
      setScripts(next);
      writeScriptaStore(next);
    } else {
      const created: ScriptaDoc = {
        id: `scripta_${Date.now()}`,
        ...payload,
        version: "1.0",
        versionNum: 1,
        updatedAt: now,
      };
      const next = [created, ...scripts];
      setScripts(next);
      writeScriptaStore(next);
      setSelectedId(created.id);
    }
    setStatus("saved");
    setIsCreating(false);
    setTimeout(() => setStatus("idle"), 1200);
  }

  async function handleDelete() {
    if (!selected || !confirm(sp.deleteConfirm)) return;
    if (authMode === "real") {
      await fetch(`/api/proxy/scripts/${selected.id}`, { method: "DELETE" });
      await loadScripts({ silent: true });
    } else {
      const next = scripts.filter((s) => s.id !== selected.id);
      setScripts(next);
      writeScriptaStore(next);
    }
    setSelectedId(null);
  }

  function togglePublished(id: string) {
    const next = scripts.map((s) =>
      s.id === id ? { ...s, published: !s.published } : s,
    );
    setScripts(next);
    if (authMode !== "real") {
      writeScriptaStore(next);
    }
    if (authMode === "real") {
      const doc = next.find((s) => s.id === id);
      if (doc) {
        fetch(`/api/proxy/scripts/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ published: doc.published }),
        }).catch(() => undefined);
      }
    }
  }

  const activeScript = getActiveScripta(scripts);

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.scripts}
        title={dict.nav.scripts}
        lead={
          <>
            {sp.lead}
            {activeScript ? (
              <span className={styles.activeHint}>
                {" "}
                {sp.activeScript}: <strong>{activeScript.name}</strong> (v{activeScript.versionNum})
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            <button type="button" className={shared.btnPrimary} onClick={startCreate}>
              {sp.newScript}
            </button>
            <ModuleInfo
              buttonLabel={mi.button}
              closeLabel={mi.close}
              whoLabel={mi.whoUses}
              workflowLabel={mi.workflow}
              rulesLabel={mi.rules}
              content={mi.scripts}
            />
          </>
        }
      />

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <input
            type="search"
            placeholder={sp.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className={styles.filterTabs}>
          <button
            type="button"
            className={`${styles.filterTab} ${categoryFilter === "all" ? styles.active : ""}`}
            onClick={() => setCategoryFilter("all")}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`${styles.filterTab} ${categoryFilter === cat ? styles.active : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.scriptList}>
          {loading && scripts.length === 0 ? (
            <p className={styles.emptyState}>{sp.loading}</p>
          ) : filtered.length === 0 ? (
            <div className={styles.emptyState}>
              <p>{sp.emptyState}</p>
            </div>
          ) : (
            filtered.map((doc) => (
              <div
                key={doc.id}
                className={`${styles.scriptCard} ${selectedId === doc.id ? styles.selected : ""}`}
                onClick={() => startEdit(doc)}
                onKeyDown={(e) => e.key === "Enter" && startEdit(doc)}
                role="button"
                tabIndex={0}
              >
                <div className={styles.scriptCardHeader}>
                  <div className={styles.scriptCardInfo}>
                    <span className={styles.scriptName}>{doc.name}</span>
                    <span className={styles.scriptCategory}>{doc.category}</span>
                  </div>
                  <label className={styles.toggle} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={doc.published}
                      onChange={() => togglePublished(doc.id)}
                      aria-label={sp.publishLabel}
                    />
                    <span className={styles.toggleSlider} />
                  </label>
                </div>
                <p className={styles.scriptDesc}>{doc.description || sp.noDescription}</p>
                <div className={styles.scriptMeta}>
                  <span>v{doc.versionNum}</span>
                  <span>{doc.attachments?.length ?? 0} files</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className={styles.editorPanel}>
          {isCreating || selected ? (
            <>
              <div className={styles.editorHeader}>
                <h2>{isCreating ? sp.newScriptTitle : sp.editScriptTitle}</h2>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => { setIsCreating(false); setSelectedId(null); }}
                >
                  ×
                </button>
              </div>

              <div className={styles.editorForm}>
                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{sp.nameLabel}</label>
                    <input
                      className={styles.formInput}
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{sp.categoryLabel}</label>
                    <select
                      className={styles.formSelect}
                      value={form.category}
                      onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>{sp.descriptionLabel}</label>
                  <input
                    className={styles.formInput}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>

                <div className={styles.formGroup}>
                  <div className={styles.contentHeader}>
                    <label className={styles.formLabel}>{sp.scriptBodyLabel}</label>
                    <div className={styles.variables}>
                      <span>{sp.insertLabel}</span>
                      {SCRIPT_VARIABLES.map((v) => (
                        <button key={v.key} type="button" onClick={() => insertVariable(v.key)}>
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    className={styles.formTextarea}
                    rows={10}
                    value={form.bodyText}
                    onChange={(e) => setForm((p) => ({ ...p, bodyText: e.target.value }))}
                    placeholder={sp.scriptPlaceholder}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>{sp.notesLabel}</label>
                  <textarea
                    className={styles.formTextarea}
                    rows={4}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder={sp.notesPlaceholder}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>{sp.filesLabel}</label>
                  <input type="file" multiple accept=".txt,.md,.csv,.pdf,.doc,.docx" onChange={handleFileUpload} />
                  {attachments.length > 0 ? (
                    <ul className={styles.fileList}>
                      {attachments.map((a) => (
                        <li key={a.id}>
                          {a.name}
                          <button
                            type="button"
                            onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <label className={styles.publishRow}>
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm((p) => ({ ...p, published: e.target.checked }))}
                  />
                  {sp.publishLabel}
                </label>

                <div className={styles.editorFooter}>
                  <div className={styles.editorStatus}>
                    {status === "saving" && <span>{sp.saving}</span>}
                    {status === "saved" && <span className={styles.saved}>{sp.saved}</span>}
                  </div>
                  <div className={styles.editorActions}>
                    {!isCreating && (
                      <button type="button" className={styles.dangerBtn} onClick={handleDelete}>
                        {sp.deleteLabel}
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={handleSave}
                      disabled={!form.name.trim() || status === "saving"}
                    >
                      {sp.saveScript}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.editorEmpty}>
              <h3>Scripta</h3>
              <p>{sp.editorHint}</p>
              <button type="button" className={styles.primaryBtn} onClick={startCreate}>
                {sp.newScript}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
