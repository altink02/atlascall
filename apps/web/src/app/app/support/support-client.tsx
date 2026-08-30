"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "./support.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthUser } from "@/auth/get-auth-context";
import type { RoleCode } from "@atlascall/rbac";

type Message = {
  id: string;
  senderRole: "client" | "admin";
  senderName: string;
  body: string;
  createdAt: string;
};

type Ticket = {
  id: string;
  subject: string;
  organizationName: string;
  contactEmail: string;
  contactName: string;
  status: string;
  unreadByAdmin: number;
  unreadByClient: number;
  messages: Message[];
};

type Props = {
  role: RoleCode;
  user: AuthUser | null;
  mode: "demo" | "real";
};

export function SupportClient({ role, user, mode }: Props) {
  const dict = useDictionary();
  const s = dict.supportPage;
  const mi = dict.moduleInfo;
  const isAdmin = role === "PLATFORM_SUPER_ADMIN";

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [showNew, setShowNew] = useState(false);

  const load = useCallback(async () => {
    if (mode === "demo") {
      setTickets([]);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/proxy/support/tickets", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setTickets(json.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const active = tickets.find((t) => t.id === activeId) ?? null;

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "demo") return;
    const res = await fetch("/api/proxy/support/tickets", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        subject,
        message,
        organizationName: user?.organizationId ?? "My Organization",
        contactEmail: user?.email ?? "client@example.com",
        contactName: user?.name ?? "Client",
      }),
    });
    if (res.ok) {
      setSubject("");
      setMessage("");
      setShowNew(false);
      await load();
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !reply.trim() || mode === "demo") return;
    await fetch(`/api/proxy/support/tickets/${activeId}/reply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: reply }),
    });
    setReply("");
    await load();
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{isAdmin ? s.adminInbox : s.title}</p>
          <h1 className={shared.heroTitle}>{isAdmin ? s.adminInbox : s.title}</h1>
          <p className={shared.heroLead}>{isAdmin ? s.adminLead : s.lead}</p>
        </div>
        {!isAdmin && mode === "real" ? (
          <div className={shared.heroActions}>
            <button type="button" className={shared.btnPrimary} onClick={() => setShowNew(true)}>
              {s.newTicket}
            </button>
            <ModuleInfo
              buttonLabel={mi.button}
              closeLabel={mi.close}
              whoLabel={mi.whoUses}
              workflowLabel={mi.workflow}
              rulesLabel={mi.rules}
              content={mi.support}
            />
          </div>
        ) : null}
      </header>

      {mode === "demo" ? (
        <div className={styles.demoNote}>
          <p>{dict.common.demoBanner}</p>
          <p>{s.lead}</p>
        </div>
      ) : null}

      {showNew && mode === "real" ? (
        <form className={styles.newForm} onSubmit={createTicket}>
          <label className={styles.label}>
            {s.subject}
            <input className={shared.input} value={subject} onChange={(e) => setSubject(e.target.value)} required />
          </label>
          <label className={styles.label}>
            {s.message}
            <textarea className={styles.textarea} value={message} onChange={(e) => setMessage(e.target.value)} required rows={4} />
          </label>
          <div className={styles.formActions}>
            <button type="submit" className={shared.btnPrimary}>{s.send}</button>
            <button type="button" className={shared.btnGhost} onClick={() => setShowNew(false)}>{dict.common.cancel}</button>
          </div>
        </form>
      ) : null}

      <div className={styles.layout}>
        <aside className={styles.list}>
          {loading ? <p className={styles.empty}>{dict.common.loading}</p> : null}
          {!loading && tickets.length === 0 ? <p className={styles.empty}>{s.empty}</p> : null}
          {tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              className={activeId === t.id ? `${styles.ticket} ${styles.ticketActive}` : styles.ticket}
              onClick={() => setActiveId(t.id)}
            >
              <span className={styles.ticketSubject}>{t.subject}</span>
              <span className={styles.ticketMeta}>
                {t.contactName}
                {(isAdmin ? t.unreadByAdmin : t.unreadByClient) > 0 ? (
                  <span className={styles.unreadBadge}>{s.unread}</span>
                ) : null}
              </span>
            </button>
          ))}
        </aside>

        <section className={styles.thread}>
          {!active ? (
            <p className={styles.empty}>{s.empty}</p>
          ) : (
            <>
              <h2 className={styles.threadTitle}>{active.subject}</h2>
              <ul className={styles.messages}>
                {active.messages.map((m) => (
                  <li key={m.id} className={m.senderRole === "admin" ? styles.msgAdmin : styles.msgClient}>
                    <span className={styles.msgAuthor}>
                      {m.senderRole === "admin" ? s.platform : s.you}
                    </span>
                    <p>{m.body}</p>
                    <time className={styles.msgTime}>{new Date(m.createdAt).toLocaleString()}</time>
                  </li>
                ))}
              </ul>
              {mode === "real" ? (
                <form className={styles.replyForm} onSubmit={sendReply}>
                  <textarea
                    className={styles.textarea}
                    placeholder={s.placeholder}
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    rows={3}
                  />
                  <button type="submit" className={shared.btnPrimary} disabled={!reply.trim()}>
                    {s.reply}
                  </button>
                </form>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
