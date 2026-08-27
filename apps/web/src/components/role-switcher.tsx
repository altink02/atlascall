"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ROLE_LABELS, type RoleCode } from "@atlascall/rbac";
import styles from "./role-switcher.module.css";

const ROLES = Object.keys(ROLE_LABELS) as RoleCode[];

type Props = {
  role: RoleCode;
  label: string;
};

export function RoleSwitcher({ role, label }: Props) {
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
            {ROLE_LABELS[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
