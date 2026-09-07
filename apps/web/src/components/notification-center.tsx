"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDictionary } from "@/i18n/client-dict";
import { safeAppHref } from "@/lib/safe-url";
import type { AuthMode } from "@/auth/session-config";
import styles from "./notification-center.module.css";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
};

type Props = {
  mode: AuthMode;
};

export function NotificationCenter({ mode }: Props) {
  const dict = useDictionary();
  const router = useRouter();
  const nc = dict.notificationCenter ?? {
    title: "Notifications",
    markAllRead: "Mark all read",
    empty: "No notifications",
    unread: "unread",
  };

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (mode !== "real") {
      setUnreadCount(0);
      setItems([]);
      return;
    }
    try {
      const res = await fetch("/api/proxy/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        setItems(
          (json.data.items ?? []).map((n: NotificationItem) => ({
            ...n,
            href: safeAppHref(n.href),
          })),
        );
        setUnreadCount(json.data.unreadCount ?? 0);
      }
    } catch {
      /* ignore */
    }
  }, [mode]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await fetch(`/api/proxy/notifications/${id}/read`, { method: "PATCH" });
    } catch {
      void load();
    }
  }

  async function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await fetch("/api/proxy/notifications/read-all", { method: "PATCH" });
    } catch {
      void load();
    }
  }

  function openNotification(n: NotificationItem) {
    const safeHref = safeAppHref(n.href);
    if (!n.read) void markRead(n.id);
    setOpen(false);
    if (safeHref) router.push(safeHref);
  }

  return (
    <div className={styles.wrap} ref={panelRef}>
      <button
        type="button"
        className={styles.bell}
        aria-label={nc.title}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        🔔
        {unreadCount > 0 ? <span className={styles.badge}>{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
      </button>

      {open ? (
        <div className={styles.panel} role="dialog" aria-label={nc.title}>
          <div className={styles.panelHead}>
            <strong>{nc.title}</strong>
            {unreadCount > 0 ? (
              <button type="button" className={styles.markAll} onClick={() => void markAllRead()}>
                {nc.markAllRead}
              </button>
            ) : null}
          </div>
          <div className={styles.list}>
            {items.length === 0 ? (
              <p className={styles.empty}>{nc.empty}</p>
            ) : (
              items.map((n) => {
                const safeHref = safeAppHref(n.href);
                return (
                  <div
                    key={n.id}
                    className={n.read ? styles.item : `${styles.item} ${styles.unread}`}
                    onClick={() => openNotification(n)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openNotification(n);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className={styles.itemTitle}>{n.title}</div>
                    {n.body ? <div className={styles.itemBody}>{n.body}</div> : null}
                    {safeHref ? (
                      <span className={styles.itemLink} aria-hidden>
                        →
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
