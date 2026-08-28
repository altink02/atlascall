"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "../../app.module.css";
import local from "./integrations.module.css";
import type { Dictionary } from "@/i18n/types";

type Field = {
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder?: string;
  help?: string;
  secret?: boolean;
  options?: { value: string; label: string }[];
};

type Definition = {
  id: string;
  category: string;
  name: string;
  description: string;
  docsUrl?: string;
  adapterImplemented: boolean;
  fields: Field[];
};

type Config = {
  id: string;
  definitionId: string;
  category: string;
  enabled: boolean;
  status: string;
  settings: Record<string, string | boolean>;
  secretsConfigured: string[];
  lastTestAt?: string;
  lastTestOk?: boolean;
  lastTestDetail?: string;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

type Props = { dict: Dictionary };

export function IntegrationsClient({ dict }: Props) {
  const [catalog, setCatalog] = useState<Definition[]>([]);
  const [configs, setConfigs] = useState<Config[]>([]);
  const [selectedId, setSelectedId] = useState("numbers.telnyx");
  const [formSettings, setFormSettings] = useState<
    Record<string, string | boolean>
  >({});
  const [formSecrets, setFormSecrets] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const categories = useMemo(
    () =>
      [
        { id: "numbers", label: dict.integrations.catNumbers },
        { id: "sip", label: dict.integrations.catSip },
        { id: "billing", label: dict.integrations.catBilling },
        { id: "crm", label: dict.integrations.catCrm },
        { id: "email", label: dict.integrations.catEmail },
      ] as const,
    [dict],
  );

  const statusLabel = useCallback(
    (status: string | undefined) => {
      if (!status) return dict.common.dash;
      const map = dict.status as Record<string, string>;
      return map[status] ?? status;
    },
    [dict],
  );

  const load = useCallback(async () => {
    setError("");
    try {
      const [cRes, iRes] = await Promise.all([
        fetch(`${API}/admin/integrations/catalog`),
        fetch(`${API}/admin/integrations`),
      ]);
      if (!cRes.ok || !iRes.ok) throw new Error("API down");
      const cJson = (await cRes.json()) as { integrations: Definition[] };
      const iJson = (await iRes.json()) as { items: Config[] };
      setCatalog(cJson.integrations);
      setConfigs(iJson.items);
    } catch {
      setError(dict.integrations.apiDown.replace("{url}", API));
    }
  }, [dict]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedDef = useMemo(
    () => catalog.find((d) => d.id === selectedId),
    [catalog, selectedId],
  );
  const selectedCfg = useMemo(
    () => configs.find((c) => c.definitionId === selectedId),
    [configs, selectedId],
  );

  useEffect(() => {
    if (!selectedCfg || !selectedDef) return;
    setEnabled(selectedCfg.enabled);
    setFormSettings({ ...selectedCfg.settings });
    setFormSecrets({});
    setMessage("");
  }, [selectedCfg, selectedDef]);

  async function save() {
    if (!selectedDef) return;
    setBusy(true);
    setMessage("");
    try {
      const secrets: Record<string, string> = {};
      for (const [k, v] of Object.entries(formSecrets)) {
        if (v.trim()) secrets[k] = v.trim();
      }
      const res = await fetch(`${API}/admin/integrations/${selectedDef.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          settings: formSettings,
          ...(Object.keys(secrets).length ? { secrets } : {}),
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      setMessage(dict.integrations.saved);
      setFormSecrets({});
      await load();
    } catch {
      setMessage(dict.integrations.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  async function runTest() {
    if (!selectedDef) return;
    setBusy(true);
    try {
      const res = await fetch(
        `${API}/admin/integrations/${selectedDef.id}/test`,
        { method: "POST" },
      );
      const json = (await res.json()) as { ok: boolean; detail: string };
      setMessage(json.detail);
      await load();
    } catch {
      setMessage(dict.integrations.testFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={local.page}>
      <div className={local.header}>
        <div className={local.headerInfo}>
          <h1>{dict.integrations.title}</h1>
          <p className={styles.lead}>{dict.integrations.lead}</p>
        </div>
        <div className={local.headerMeta}>
          <div className={local.statusBadge}>
            <span className={local.count}>{configs.filter((c) => c.enabled).length}</span>
            <span>Enabled</span>
          </div>
        </div>
      </div>
      {error ? <p className={local.warn}>{error}</p> : null}

      <div className={local.layout}>
        <div className={local.list}>
          {categories.map((cat) => (
            <section key={cat.id}>
              <h2 className={local.cat}>{cat.label}</h2>
              <ul>
                {catalog
                  .filter((d) => d.category === cat.id)
                  .map((d) => {
                    const cfg = configs.find((c) => c.definitionId === d.id);
                    return (
                      <li key={d.id}>
                        <button
                          type="button"
                          className={
                            selectedId === d.id ? local.activeItem : local.item
                          }
                          onClick={() => setSelectedId(d.id)}
                        >
                          <span>{d.name}</span>
                          <span className={local.badge}>
                            {statusLabel(cfg?.status)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>

        <div className={local.detail}>
          {selectedDef ? (
            <>
              <header className={local.detailHead}>
                <div className={local.detailHeadContent}>
                  <h2>{selectedDef.name}</h2>
                  <p>{selectedDef.description}</p>
                  {selectedDef.docsUrl ? (
                    <a
                      href={selectedDef.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {dict.integrations.docsLink}
                    </a>
                  ) : null}
                </div>
                <label className={local.toggle}>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                  />
                  {dict.common.enabled}
                </label>
              </header>

              {!selectedDef.adapterImplemented ? (
                <p className={local.info}>{dict.integrations.adapterPending}</p>
              ) : null}

              <div className={local.fields}>
                {selectedDef.fields.map((field) => (
                  <label key={field.key} className={local.field}>
                    <span>
                      {field.label}
                      {field.required ? " *" : ""}
                      {field.secret &&
                      selectedCfg?.secretsConfigured.includes(field.key) ? (
                        <em className={local.secretOk}>
                          {dict.integrations.alreadyStored}
                        </em>
                      ) : null}
                    </span>
                    {field.type === "select" ? (
                      <select
                        value={String(formSettings[field.key] ?? "")}
                        onChange={(e) =>
                          setFormSettings((s) => ({
                            ...s,
                            [field.key]: e.target.value,
                          }))
                        }
                      >
                        {(field.options ?? []).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "boolean" ? (
                      <input
                        type="checkbox"
                        checked={Boolean(formSettings[field.key])}
                        onChange={(e) =>
                          setFormSettings((s) => ({
                            ...s,
                            [field.key]: e.target.checked,
                          }))
                        }
                      />
                    ) : (
                      <input
                        type={field.type === "password" ? "password" : "text"}
                        placeholder={
                          field.secret &&
                          selectedCfg?.secretsConfigured.includes(field.key)
                            ? "••••••••"
                            : field.placeholder
                        }
                        value={
                          field.secret
                            ? (formSecrets[field.key] ?? "")
                            : String(formSettings[field.key] ?? "")
                        }
                        onChange={(e) => {
                          if (field.secret) {
                            setFormSecrets((s) => ({
                              ...s,
                              [field.key]: e.target.value,
                            }));
                          } else {
                            setFormSettings((s) => ({
                              ...s,
                              [field.key]: e.target.value,
                            }));
                          }
                        }}
                        autoComplete="off"
                      />
                    )}
                    {field.help ? <small>{field.help}</small> : null}
                  </label>
                ))}
                {selectedDef.fields.length === 0 ? (
                  <p className={local.info}>{dict.integrations.noKeysRequired}</p>
                ) : null}
              </div>

              <div className={local.detailActions}>
                <button
                  type="button"
                  className={`${local.actionBtn} ${local.actionBtnPrimary}`}
                  disabled={busy}
                  onClick={() => void save()}
                >
                  {dict.common.save}
                </button>
                <button
                  type="button"
                  className={`${local.actionBtn} ${local.actionBtnSecondary}`}
                  disabled={busy}
                  onClick={() => void runTest()}
                >
                  {dict.common.test}
                </button>
              </div>
              {message ? <p className={local.message}>{message}</p> : null}
              {selectedCfg?.lastTestDetail ? (
                <p className={local.fine}>
                  {dict.integrations.lastTest.replace(
                    "{detail}",
                    selectedCfg.lastTestDetail,
                  )}
                </p>
              ) : null}
            </>
          ) : (
            <div className={local.fields}>
              <p className={styles.lead}>{dict.integrations.selectProvider}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
