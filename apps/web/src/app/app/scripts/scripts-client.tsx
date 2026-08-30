"use client";

import { useState } from "react";
import styles from "./scripts.module.css";
import { useDictionary } from "@/i18n/client-dict";

type Script = {
  id: string;
  name: string;
  description: string;
  content: string;
  version: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category: string;
};

const CATEGORIES = ["Sales", "Support", "Survey", "Appointment", "Follow-up", "General"];

const DEMO_SCRIPTS: Script[] = [
  {
    id: "s1",
    name: "B2B Sales Pitch",
    description: "Opening pitch for B2B prospects",
    content: "Hello {{firstName}},\n\nMy name is {{agentName}} from AtlasCall. I'm reaching out because {{company}} could benefit from our outbound solution...\n\n{{objection_handlers}}\n\n{{closing}}",
    version: 3,
    isActive: true,
    createdAt: "2026-08-15",
    updatedAt: "2026-08-25",
    category: "Sales",
  },
  {
    id: "s2",
    name: "Appointment Setting",
    description: "Schedule a demo appointment",
    content: "Hi {{firstName}},\n\nI'm calling from AtlasCall. Would you have 15 minutes this week to see how we can help {{company}}?\n\n{{availability_check}}",
    version: 2,
    isActive: true,
    createdAt: "2026-08-10",
    updatedAt: "2026-08-20",
    category: "Appointment",
  },
  {
    id: "s3",
    name: "Support Follow-up",
    description: "Post-call support check",
    content: "Hello {{firstName}},\n\nThis is {{agentName}} following up on your recent interaction. Is everything working as expected?\n\n{{support_details}}",
    version: 1,
    isActive: false,
    createdAt: "2026-08-18",
    updatedAt: "2026-08-18",
    category: "Support",
  },
];

export function ScriptsClient() {
  const dict = useDictionary();
  const [scripts, setScripts] = useState<Script[]>(DEMO_SCRIPTS);
  const [selectedScript, setSelectedScript] = useState<Script | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    content: "",
    category: "Sales",
  });
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const filteredScripts = scripts.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === "all" || s.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  function handleCreate() {
    setIsCreating(true);
    setSelectedScript(null);
    setFormData({ name: "", description: "", content: "", category: "Sales" });
  }

  function handleEdit(script: Script) {
    setSelectedScript(script);
    setIsCreating(false);
    setFormData({
      name: script.name,
      description: script.description,
      content: script.content,
      category: script.category,
    });
  }

  function handleSave() {
    if (!formData.name.trim()) return;
    setSaveStatus("saving");

    const today = new Date().toISOString().slice(0, 10);

    setTimeout(() => {
      if (selectedScript) {
        // Update existing
        setScripts((prev) =>
          prev.map((s) =>
            s.id === selectedScript.id
              ? { ...s, ...formData, version: s.version + 1, updatedAt: today }
              : s
          )
        );
      } else {
        // Create new
        const newScript: Script = {
          id: `s_${Date.now()}`,
          ...formData,
          version: 1,
          isActive: false,
          createdAt: today,
          updatedAt: today,
        };
        setScripts((prev) => [newScript, ...prev]);
      }
      setSaveStatus("saved");
      setTimeout(() => {
        setSaveStatus("idle");
        setIsCreating(false);
        setSelectedScript(null);
      }, 1000);
    }, 500);
  }

  function handleDelete(id: string) {
    if (confirm("Are you sure you want to delete this script?")) {
      setScripts((prev) => prev.filter((s) => s.id !== id));
      if (selectedScript?.id === id) {
        setSelectedScript(null);
      }
    }
  }

  function handleToggleActive(id: string) {
    setScripts((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s))
    );
  }

  function insertVariable(variable: string) {
    setFormData((prev) => ({
      ...prev,
      content: prev.content + `{{${variable}}}`,
    }));
  }

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1>{dict.nav.scripts}</h1>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>{dict.demo.pageAgentLead}</p>
          <p>Create and manage call scripts for your agents</p>
        </div>
        <button className={styles.primaryBtn} onClick={handleCreate}>
          + New Script
        </button>
      </div>

      {/* Filters */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <span>🔍</span>
          <input
            type="text"
            placeholder="Search scripts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className={styles.filterTabs}>
          <button
            className={`${styles.filterTab} ${categoryFilter === "all" ? styles.active : ""}`}
            onClick={() => setCategoryFilter("all")}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`${styles.filterTab} ${categoryFilter === cat ? styles.active : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className={styles.content}>
        {/* Script List */}
        <div className={styles.scriptList}>
          {filteredScripts.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}>📝</span>
              <p>No scripts found. Create your first script!</p>
            </div>
          ) : (
            filteredScripts.map((script) => (
              <div
                key={script.id}
                className={`${styles.scriptCard} ${selectedScript?.id === script.id ? styles.selected : ""}`}
                onClick={() => handleEdit(script)}
              >
                <div className={styles.scriptCardHeader}>
                  <div className={styles.scriptCardInfo}>
                    <span className={styles.scriptName}>{script.name}</span>
                    <span className={styles.scriptCategory}>{script.category}</span>
                  </div>
                  <div className={styles.scriptCardActions}>
                    <label className={styles.toggle} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={script.isActive}
                        onChange={() => handleToggleActive(script.id)}
                      />
                      <span className={styles.toggleSlider} />
                    </label>
                  </div>
                </div>
                <p className={styles.scriptDesc}>{script.description}</p>
                <div className={styles.scriptMeta}>
                  <span>v{script.version}</span>
                  <span>Updated {script.updatedAt}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Editor Panel */}
        <div className={styles.editorPanel}>
          {(isCreating || selectedScript) ? (
            <>
              <div className={styles.editorHeader}>
                <h2>{isCreating ? "New Script" : "Edit Script"}</h2>
                <button
                  className={styles.closeBtn}
                  onClick={() => { setIsCreating(false); setSelectedScript(null); }}
                >
                  ✕
                </button>
              </div>

              <div className={styles.editorForm}>
                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Name *</label>
                    <input
                      className={styles.formInput}
                      type="text"
                      placeholder="e.g., B2B Sales Pitch"
                      value={formData.name}
                      onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Category</label>
                    <select
                      className={styles.formSelect}
                      value={formData.category}
                      onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Description</label>
                  <input
                    className={styles.formInput}
                    type="text"
                    placeholder="Brief description of when to use this script"
                    value={formData.description}
                    onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  />
                </div>

                <div className={styles.formGroup}>
                  <div className={styles.contentHeader}>
                    <label className={styles.formLabel}>Script Content</label>
                    <div className={styles.variables}>
                      <span>Insert:</span>
                      <button type="button" onClick={() => insertVariable("firstName")}>First Name</button>
                      <button type="button" onClick={() => insertVariable("company")}>Company</button>
                      <button type="button" onClick={() => insertVariable("agentName")}>Agent Name</button>
                      <button type="button" onClick={() => insertVariable("objection_handlers")}>Objections</button>
                      <button type="button" onClick={() => insertVariable("closing")}>Closing</button>
                    </div>
                  </div>
                  <textarea
                    className={styles.formTextarea}
                    rows={12}
                    placeholder="Write your script here. Use {{variableName}} for dynamic fields..."
                    value={formData.content}
                    onChange={(e) => setFormData((prev) => ({ ...prev, content: e.target.value }))}
                  />
                </div>

                <div className={styles.editorFooter}>
                  <div className={styles.editorStatus}>
                    {saveStatus === "saving" && <span className={styles.saving}>Saving...</span>}
                    {saveStatus === "saved" && <span className={styles.saved}>✓ Saved</span>}
                  </div>
                  <div className={styles.editorActions}>
                    {!isCreating && (
                      <button
                        className={styles.dangerBtn}
                        onClick={() => handleDelete(selectedScript!.id)}
                      >
                        Delete
                      </button>
                    )}
                    <button
                      className={styles.secondaryBtn}
                      onClick={() => { setIsCreating(false); setSelectedScript(null); }}
                    >
                      Cancel
                    </button>
                    <button
                      className={styles.primaryBtn}
                      onClick={handleSave}
                      disabled={!formData.name.trim() || saveStatus === "saving"}
                    >
                      {saveStatus === "saving" ? "Saving..." : "Save Script"}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.editorEmpty}>
              <span className={styles.emptyIcon}>📝</span>
              <h3>Script Editor</h3>
              <p>Select a script to edit or create a new one</p>
              <button className={styles.primaryBtn} onClick={handleCreate}>
                + Create Script
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
