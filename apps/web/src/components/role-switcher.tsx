"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { RoleCode } from "@atlascall/rbac";
import type { Dictionary } from "@/i18n/types";
import styles from "./role-switcher.module.css";

const ROLES: RoleCode[] = [
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
  "VIEWER",
];

type Props = {
  role: RoleCode;
  label: string;
  roleLabels: Dictionary["roles"];
};

export function RoleSwitcher({ role, label, roleLabels }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  async function onChange(next: string) {
    await fetch("/api/role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: next }),
    });
    startTransition(() => router.refresh());
  }

  return (
    <label className={styles.wrap}>
      <span className={styles.caption}>{label}</span>
      <select
        className={styles.select}
        value={role}
        disabled={pending}
        aria-label={label}
        onChange={(e) => void onChange(e.target.value)}
      >
        {ROLES.map((code) => (
          <option key={code} value={code}>
            {roleLabels[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
