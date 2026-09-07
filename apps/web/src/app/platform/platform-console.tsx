"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import type { AuthMode } from "@/auth/session-config";
import type { Dictionary } from "@/i18n/types";
import styles from "./platform.module.css";

type Tab =
    | "overview"
    | "approvals"
    | "clients"
    | "users"
    | "rates"
    | "providers"
    | "flags"
    | "settings"
    | "vouchers"
    | "invoices"
    | "billing"
    | "health"
    | "support"
    | "audit"
    | "profile";

type BillingApprovalRow = {
  id: string;
  organizationId: string;
  kind: string;
  status: string;
  amountCents: number | null;
  planCode: string | null;
  note: string | null;
  paymentRef: string | null;
  stripeSessionId: string | null;
  createdAt: string;
  organization?: { id: string; name: string; slug: string };
};

type PendingRegistration = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  organization?: {
    id: string;
    name: string;
    slug: string;
    country: string;
    businessProfile?: Record<string, unknown> | null;
    createdAt: string;
  } | null;
  businessProfile?: Record<string, unknown> | null;
};

type Organization = {
  id: string;
  name: string;
  slug: string;
  country: string;
  manualSuspend: boolean;
  planCode: string | null;
  userCount: number;
  leadCount: number;
  childCount?: number;
  status: string;
  billingMode?: string;
  orgKind?: string;
  parentOrganizationId?: string | null;
  walletBalanceCents?: number;
  dailySpendLimitCents?: number | null;
  monthlySpendLimitCents?: number | null;
  businessProfile?: Record<string, unknown> | null;
  createdAt: string;
};

type PlatformUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
  registrationStatus: string;
  organization?: { id: string; name: string; slug: string } | null;
  lastLoginAt: string | null;
  createdAt: string;
};

type Profile = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

type AuditEntry = {
  id: string;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
};

type SupportTicket = {
  id: string;
  subject: string;
  organizationName: string;
  contactEmail: string;
  status: string;
  unreadByAdmin?: boolean;
  updatedAt: string;
};

type ProviderDefinition = {
  id: string;
  category: string;
  name: string;
  description: string;
  adapterImplemented: boolean;
};

type HealthComponent = {
  name: string;
  status: string;
  detail?: string;
  checkedAt: string;
};

type SystemHealth = {
  status: string;
  version: string;
  components: HealthComponent[];
  checkedAt: string;
};

type Props = {
  dict: Dictionary;
  authMode: AuthMode;
};

const API = "/api/proxy";

export function PlatformConsole({ dict, authMode }: Props) {
  const p = dict.platform;
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [overview, setOverview] = useState<{
    customers: { total: number; active: number; suspended: number };
    users: { admins: number; agents: number };
    callsToday: { total: number; answered: number; failed: number };
    wallet: { totalBalanceCents: number; lowBalance: Array<{ name: string; balanceCents: number }> };
    revenueTodayCents: number;
    recentUsers: Array<{ name: string; email: string; role: string; organization?: { name: string } | null }>;
    recentBilling: Array<{ type: string; amountCents: number; organizationName: string; description: string | null }>;
  } | null>(null);
  const [rates, setRates] = useState<
    Array<{
      id: string;
      prefix: string;
      country: string | null;
      destinationType: string;
      sellMilliCentsPerMinute: number;
      buyMilliCentsPerMinute: number;
      enabled: boolean;
    }>
  >([]);
  const [rateForm, setRateForm] = useState({
    prefix: "33",
    country: "FR",
    destinationType: "fixed",
    sellMilliCentsPerMinute: "900",
    buyMilliCentsPerMinute: "600",
  });
  const [packageForm, setPackageForm] = useState({
    organizationId: "",
    label: "France fixed minutes",
    minutes: "1000",
    destinationScope: "33",
  });
  const [quotaForm, setQuotaForm] = useState({
    organizationId: "",
    resource: "agents",
    limitValue: "25",
  });
  const [spendForm, setSpendForm] = useState({
    organizationId: "",
    dailyEuros: "",
    monthlyEuros: "",
  });

  const [pending, setPending] = useState<PendingRegistration[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [providers, setProviders] = useState<ProviderDefinition[]>([]);
  const [assignedTrunks, setAssignedTrunks] = useState<
    Array<{ id: string; definitionId: string; organizationId: string; enabled: boolean; status: string }>
  >([]);
  const [trunkAssign, setTrunkAssign] = useState({ organizationId: "", definitionId: "sip.commpeak" });
  const [featureFlags, setFeatureFlags] = useState<
    Array<{ id?: string; key: string; description: string | null; enabled: boolean }>
  >([]);
  const [platformSettings, setPlatformSettings] = useState<{
    maintenanceMode: boolean;
    maintenanceMessage: string;
  } | null>(null);
  const [settingsMessageDraft, setSettingsMessageDraft] = useState(
    "The platform is under maintenance. Please try again later.",
  );
  const [vouchers, setVouchers] = useState<
    Array<{
      id: string;
      code: string;
      creditCents: number;
      maxRedemptions: number;
      redemptionCount: number;
      status: string;
      expiresAt: string | null;
      organizationId: string | null;
      description: string | null;
    }>
  >([]);
  const [voucherForm, setVoucherForm] = useState({
    code: "",
    creditEuros: "10",
    maxRedemptions: "1",
    expiresAt: "",
    organizationId: "",
    description: "",
  });
  const [invoices, setInvoices] = useState<
    Array<{
      id: string;
      number: string;
      status: string;
      totalCents: number;
      usageCents: number;
      planFeeCents: number;
      creditsCents: number;
      periodStart: string;
      periodEnd: string;
      organization?: { id: string; name: string; slug: string };
    }>
  >([]);
  const [invoiceForm, setInvoiceForm] = useState({
    organizationId: "",
    periodStart: "",
    periodEnd: "",
    includePlanFee: true,
  });
  const [health, setHealth] = useState<SystemHealth | null>(null);

  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [editUser, setEditUser] = useState<PlatformUser | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);

  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [tenantForm, setTenantForm] = useState({
    name: "",
    slug: "",
    planCode: "growth",
    billingMode: "hybrid",
    adminEmail: "",
    adminName: "",
    adminPassword: "",
    country: "FR",
    initialBalanceCents: 10000,
    orgKind: "customer",
    parentOrganizationId: "",
  });

  const [createUserForm, setCreateUserForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "AGENT",
    organizationId: "",
  });

  const [walletForm, setWalletForm] = useState({
    organizationId: "",
    amountEuros: "10",
    reason: "",
    mode: "topup" as "topup" | "deduct" | "bonus",
  });
  const [billingApprovals, setBillingApprovals] = useState<BillingApprovalRow[]>([]);

  const isReal = authMode === "real";

  const loadPending = useCallback(async () => {
    if (!isReal) {
      setPending([]);
      return;
    }
    const res = await fetch(`${API}/platform/registrations`, { cache: "no-store" });
    if (!res.ok) throw new Error("load pending");
    const json = await res.json();
    setPending(json.data ?? []);
  }, [isReal]);

  const loadOrgs = useCallback(async () => {
    if (!isReal) {
      setOrgs([]);
      return;
    }
    const res = await fetch(`${API}/platform/organizations`, { cache: "no-store" });
    if (!res.ok) throw new Error("load orgs");
    const json = await res.json();
    setOrgs(json.data ?? []);
  }, [isReal]);

  const loadUsers = useCallback(async () => {
    if (!isReal) {
      setUsers([]);
      return;
    }
    const res = await fetch(`${API}/platform/users`, { cache: "no-store" });
    if (!res.ok) throw new Error("load users");
    const json = await res.json();
    setUsers(json.data ?? []);
  }, [isReal]);

  const loadAudit = useCallback(async () => {
    if (!isReal) {
      setAuditLogs([]);
      return;
    }
    const res = await fetch(`${API}/audit/logs?limit=100`, { cache: "no-store" });
    if (!res.ok) throw new Error("load audit");
    const json = await res.json();
    setAuditLogs(json.data ?? []);
  }, [isReal]);

  const loadSupport = useCallback(async () => {
    if (!isReal) {
      setSupportTickets([]);
      return;
    }
    const res = await fetch(`${API}/support/tickets`, { cache: "no-store" });
    if (!res.ok) throw new Error("load support");
    const json = await res.json();
    setSupportTickets(json.data ?? []);
  }, [isReal]);

  const loadProviders = useCallback(async () => {
    if (!isReal) {
      setProviders([]);
      setAssignedTrunks([]);
      return;
    }
    const [catalogRes, listRes] = await Promise.all([
      fetch(`${API}/admin/integrations/catalog`, { cache: "no-store" }),
      fetch(`${API}/admin/integrations`, { cache: "no-store" }),
    ]);
    if (!catalogRes.ok) throw new Error("load providers");
    const catalogJson = (await catalogRes.json()) as {
      integrations?: ProviderDefinition[];
      data?: { integrations?: ProviderDefinition[] };
    };
    setProviders(catalogJson.integrations ?? catalogJson.data?.integrations ?? []);
    if (listRes.ok) {
      const listJson = (await listRes.json()) as {
        items?: Array<{
          id: string;
          definitionId: string;
          organizationId?: string;
          enabled: boolean;
          status: string;
        }>;
      };
      setAssignedTrunks(
        (listJson.items ?? [])
          .filter((i) => Boolean(i.organizationId) && i.definitionId.startsWith("sip."))
          .map((i) => ({
            id: i.id,
            definitionId: i.definitionId,
            organizationId: i.organizationId ?? "",
            enabled: i.enabled,
            status: i.status,
          })),
      );
    }
  }, [isReal]);

  const loadFlags = useCallback(async () => {
    if (!isReal) {
      setFeatureFlags([]);
      return;
    }
    const res = await fetch(`${API}/feature-flags`, { cache: "no-store" });
    if (!res.ok) throw new Error("load flags");
    const json = await res.json();
    setFeatureFlags(json.data?.items ?? []);
  }, [isReal]);

  const loadPlatformSettings = useCallback(async () => {
    if (!isReal) {
      setPlatformSettings({
        maintenanceMode: false,
        maintenanceMessage: "The platform is under maintenance. Please try again later.",
      });
      return;
    }
    const res = await fetch(`${API}/platform/settings`, { cache: "no-store" });
    if (!res.ok) throw new Error("load settings");
    const json = await res.json();
    const data = json.data as { maintenanceMode: boolean; maintenanceMessage: string };
    setPlatformSettings(data);
    setSettingsMessageDraft(data.maintenanceMessage);
  }, [isReal]);

  const loadVouchers = useCallback(async () => {
    if (!isReal) {
      setVouchers([]);
      return;
    }
    const res = await fetch(`${API}/vouchers`, { cache: "no-store" });
    if (!res.ok) throw new Error("load vouchers");
    const json = await res.json();
    setVouchers(json.data?.items ?? []);
  }, [isReal]);

  const loadInvoices = useCallback(async () => {
    if (!isReal) {
      setInvoices([]);
      return;
    }
    const res = await fetch(`${API}/invoices?limit=100`, { cache: "no-store" });
    if (!res.ok) throw new Error("load invoices");
    const json = await res.json();
    setInvoices(json.data?.items ?? []);
  }, [isReal]);

  const loadHealth = useCallback(async () => {
    if (!isReal) {
      setHealth(null);
      return;
    }
    const res = await fetch(`${API}/health/detail`, { cache: "no-store" });
    if (!res.ok) {
      const live = await fetch(`${API}/health/live`, { cache: "no-store" });
      if (!live.ok) throw new Error("load health");
      setHealth({
        status: "ok",
        version: "—",
        components: [{ name: "api", status: "ok", detail: "Live probe (detail requires health token)" }],
        checkedAt: new Date().toISOString(),
      } as SystemHealth);
      return;
    }
    setHealth((await res.json()) as SystemHealth);
  }, [isReal]);

  const loadProfile = useCallback(async () => {
    if (!isReal) {
      setProfile({ id: "demo", email: "admin@demo.local", name: "Platform Admin", role: "PLATFORM_SUPER_ADMIN", createdAt: new Date().toISOString() });
      setProfileName("Platform Admin");
      setProfileEmail("admin@demo.local");
      return;
    }
    const meRes = await fetch("/api/auth/me", { cache: "no-store" });
    if (!meRes.ok) throw new Error("load profile");
    const json = await meRes.json();
    const me = json.data as Profile;
    setProfile(me);
    setProfileName(me.name);
    setProfileEmail(me.email);
  }, [isReal]);

  const loadOverview = useCallback(async () => {
    if (!isReal) {
      setOverview(null);
      return;
    }
    const res = await fetch(`${API}/platform/overview`, { cache: "no-store" });
    if (!res.ok) throw new Error("load overview");
    const json = await res.json();
    setOverview(json.data ?? null);
    await Promise.all([loadHealth(), loadPlatformSettings()]);
  }, [isReal, loadHealth, loadPlatformSettings]);

  const loadRates = useCallback(async () => {
    if (!isReal) {
      setRates([]);
      return;
    }
    const res = await fetch(`${API}/rates`, { cache: "no-store" });
    if (!res.ok) throw new Error("load rates");
    const json = await res.json();
    setRates(json.data?.items ?? []);
  }, [isReal]);

  const loadBillingApprovals = useCallback(async () => {
    if (!isReal) {
      setBillingApprovals([]);
      return;
    }
    const res = await fetch(`${API}/platform/billing-approvals`, { cache: "no-store" });
    if (!res.ok) throw new Error("load billing approvals");
    const json = await res.json();
    setBillingApprovals(json.data ?? []);
  }, [isReal]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadPending(), loadOrgs(), loadUsers()]);
      if (tab === "overview") await loadOverview();
      if (tab === "profile") await loadProfile();
      if (tab === "audit") await loadAudit();
      if (tab === "support") await loadSupport();
      if (tab === "providers") await loadProviders();
      if (tab === "flags") await loadFlags();
      if (tab === "settings") await loadPlatformSettings();
      if (tab === "vouchers") await loadVouchers();
      if (tab === "invoices") await loadInvoices();
      if (tab === "health") await loadHealth();
      if (tab === "rates") await loadRates();
      if (tab === "billing" || tab === "clients") await loadBillingApprovals();
    } catch {
      setError(p.loadError);
    } finally {
      setLoading(false);
    }
  }, [loadPending, loadOrgs, loadUsers, loadProfile, loadAudit, loadSupport, loadProviders, loadFlags, loadPlatformSettings, loadVouchers, loadInvoices, loadHealth, loadOverview, loadRates, loadBillingApprovals, tab, p.loadError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (tab === "overview") void loadOverview();
    if (tab === "profile") void loadProfile();
    if (tab === "audit") void loadAudit();
    if (tab === "support") void loadSupport();
    if (tab === "providers") {
      void loadProviders();
      void loadOrgs();
    }
    if (tab === "flags") void loadFlags();
    if (tab === "settings") void loadPlatformSettings();
    if (tab === "vouchers") void loadVouchers();
    if (tab === "invoices") {
      void loadInvoices();
      void loadOrgs();
    }
    if (tab === "health") void loadHealth();
    if (tab === "rates") void loadRates();
    if (tab === "billing" || tab === "clients") void loadBillingApprovals();
  }, [tab, loadProfile, loadAudit, loadSupport, loadProviders, loadFlags, loadPlatformSettings, loadVouchers, loadInvoices, loadHealth, loadOverview, loadRates, loadOrgs, loadBillingApprovals]);

  async function approve(userId: string) {
    setMessage("");
    setError("");
    const res = await fetch(`${API}/platform/registrations/${userId}/approve`, { method: "POST" });
    if (!res.ok) {
      setError(p.approveFailed);
      return;
    }
    setMessage(p.approved);
    await refresh();
  }

  async function reject(userId: string) {
    if (!rejectReason.trim()) return;
    setMessage("");
    setError("");
    const res = await fetch(`${API}/platform/registrations/${userId}/reject`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: rejectReason }),
    });
    if (!res.ok) {
      setError(p.rejectFailed);
      return;
    }
    setRejectId(null);
    setRejectReason("");
    setMessage(p.rejected);
    await refresh();
  }

  async function toggleSuspend(org: Organization) {
    const res = await fetch(`${API}/platform/organizations/${org.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ manualSuspend: !org.manualSuspend }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    setMessage(org.manualSuspend ? p.orgActivated : p.orgSuspended);
    await loadOrgs();
  }

  async function saveUser() {
    if (!editUser) return;
    setGeneratedPassword(null);
    const res = await fetch(`${API}/platform/users/${editUser.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: editEmail, name: editName, role: editRole }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    if (resetPassword.length >= 8) {
      const pwRes = await fetch(`${API}/platform/users/${editUser.id}/reset-password`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPassword: resetPassword }),
      });
      if (!pwRes.ok) {
        setError(p.passwordResetFailed);
        return;
      }
      setGeneratedPassword(resetPassword);
      setResetPassword("");
    }
    setMessage(p.userSaved);
    setEditUser(null);
    await loadUsers();
  }

  function generateTempPassword() {
    const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#";
    let pw = "";
    for (let i = 0; i < 14; i++) pw += chars[Math.floor(Math.random() * chars.length)];
    setResetPassword(pw);
  }

  async function saveProfile() {
    setMessage("");
    setError("");
    if (!isReal) {
      setMessage(p.demoProfileNote);
      return;
    }
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: profileName, email: profileEmail }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    setMessage(p.profileSaved);
    await loadProfile();
  }

  async function changePassword() {
    setMessage("");
    setError("");
    if (!isReal) {
      setMessage(p.demoProfileNote);
      return;
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      setError(p.passwordChangeFailed);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setMessage(p.passwordChanged);
  }

  async function createTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!isReal) {
      setMessage(p.demoCreateNote);
      return;
    }
    const payload = {
      ...tenantForm,
      parentOrganizationId: tenantForm.parentOrganizationId || null,
    };
    const res = await fetch(`${API}/platform/tenants`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.error?.message ?? p.createFailed);
      return;
    }
    setMessage(p.tenantCreated);
    setTenantForm({
      name: "",
      slug: "",
      planCode: "growth",
      billingMode: "hybrid",
      adminEmail: "",
      adminName: "",
      adminPassword: "",
      country: "FR",
      initialBalanceCents: 10000,
      orgKind: "customer",
      parentOrganizationId: "",
    });
    await refresh();
  }

  async function createPlatformUser(e: React.FormEvent) {
    e.preventDefault();
    if (!isReal) {
      setMessage(p.demoCreateNote);
      return;
    }
    setError("");
    const res = await fetch(`${API}/platform/users`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(createUserForm),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message ?? "Create user failed");
      return;
    }
    setMessage(`Created ${createUserForm.role}: ${createUserForm.email}`);
    setCreateUserForm({ name: "", email: "", password: "", role: "AGENT", organizationId: createUserForm.organizationId });
    await loadUsers();
  }

  async function submitWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!isReal || !walletForm.organizationId) return;
    const amountCents = Math.round(Number(walletForm.amountEuros) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      setError("Enter a positive amount in euros");
      return;
    }
    if (walletForm.reason.trim().length < 3) {
      setError("Reason is required for wallet changes");
      return;
    }
    const path =
      walletForm.mode === "deduct"
        ? "deduct"
        : walletForm.mode === "bonus"
          ? "bonus"
          : "topup";
    const res = await fetch(`${API}/wallet/${walletForm.organizationId}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amountCents, reason: walletForm.reason.trim() }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message ?? "Wallet update failed");
      return;
    }
    setMessage(`Wallet ${walletForm.mode} applied (€${(amountCents / 100).toFixed(2)})`);
    setWalletForm({ ...walletForm, reason: "" });
    await loadOrgs();
  }

  async function actBillingApproval(
    id: string,
    action: "approve" | "reject" | "mark-paid",
  ) {
    if (!isReal) return;
    const body =
      action === "mark-paid"
        ? { paymentRef: window.prompt("Payment reference (bank transfer / remittance)") || "" }
        : action === "reject"
          ? { reviewNote: window.prompt("Reject reason (optional)") || "" }
          : { reviewNote: window.prompt("Approval note (optional)") || "" };
    if (action === "mark-paid" && !body.paymentRef) {
      setError("Payment reference required");
      return;
    }
    const res = await fetch(`${API}/platform/billing-approvals/${id}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message ?? `Billing ${action} failed`);
      return;
    }
    setMessage(`Billing request ${action}d`);
    await loadBillingApprovals();
    await loadOrgs();
  }

  function profileFields(reg: PendingRegistration) {
    const bp = (reg.businessProfile ?? reg.organization?.businessProfile ?? {}) as Record<string, string>;
    return [
      { label: p.fieldCompany, value: reg.organization?.name },
      { label: p.fieldEmail, value: reg.email },
      { label: p.fieldName, value: reg.name },
      { label: p.fieldLicense, value: bp.businessLicense },
      { label: p.fieldNationalId, value: bp.nationalId },
      { label: p.fieldPhone, value: bp.phone },
      { label: p.fieldCountry, value: bp.country ?? reg.organization?.country },
      { label: p.fieldPlan, value: bp.planCode },
    ].filter((f) => f.value);
  }

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: "overview", label: "Dashboard" },
    { id: "approvals", label: p.tabApprovals, badge: pending.length },
    { id: "clients", label: p.tabClients, badge: orgs.length },
    { id: "users", label: p.tabUsers, badge: users.length },
    { id: "rates", label: "Rates", badge: rates.length },
    { id: "providers", label: "Providers", badge: providers.length },
    { id: "flags", label: "Flags", badge: featureFlags.length },
    { id: "settings", label: "Settings" },
    { id: "vouchers", label: "Vouchers", badge: vouchers.length },
    { id: "invoices", label: "Invoices", badge: invoices.length },
    { id: "billing", label: "Billing queue", badge: billingApprovals.length },
    { id: "health", label: "System health" },
    { id: "support", label: p.tabSupport, badge: supportTickets.filter((t) => t.unreadByAdmin).length || supportTickets.length },
    { id: "audit", label: p.tabAudit, badge: auditLogs.length },
    { id: "profile", label: p.tabProfile },
  ];

  return (
    <>
      {!isReal ? <p className={styles.demoBanner}>{p.demoModeBanner}</p> : null}
      <p className={styles.policyBanner}>{p.policyBanner}</p>
      <p className={styles.passwordNote}>{p.passwordHashNote}</p>

      {error ? <p className={styles.error}>{error}</p> : null}
      {message ? <p className={styles.success}>{message}</p> : null}

      <div className={shared.toolbar}>
        <div className={shared.toolbarLeftScroll} role="tablist" aria-label={p.title}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? shared.chipActive : shared.chip}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.badge !== undefined && t.badge > 0 ? ` (${t.badge})` : ""}
            </button>
          ))}
        </div>
        <button type="button" className={shared.btnSecondary} onClick={() => void refresh()} disabled={loading}>
          {loading ? dict.common.loading : dict.common.refresh}
        </button>
      </div>

      <div className={shared.compactStats}>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{pending.length}</span>
          <span className={shared.compactStatLabel}>{p.tabApprovals}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{orgs.length}</span>
          <span className={shared.compactStatLabel}>{p.tabClients}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{users.length}</span>
          <span className={shared.compactStatLabel}>{p.tabUsers}</span>
        </article>
        <article className={shared.compactStat}>
          <span className={shared.compactStatValue}>{supportTickets.filter((t) => t.unreadByAdmin).length}</span>
          <span className={shared.compactStatLabel}>{p.tabSupport}</span>
        </article>
      </div>

      {tab === "overview" && (
        <>
          <section className={shared.panel} data-testid="platform-command-center">
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>Command center</span>
              <button type="button" className={shared.btnSecondary} onClick={() => void loadOverview()}>
                Refresh
              </button>
            </div>
            <div className={shared.panelBody}>
              <div className={styles.commandGrid}>
                {(() => {
                  const comps = health?.components ?? [];
                  const broken = comps.filter((c) => c.status !== "ok" && c.status !== "healthy");
                  const healthOk = health?.status === "ok" || health?.status === "healthy";
                  const lowBal = overview?.wallet.lowBalance?.length ?? 0;
                  const suspended = overview?.customers.suspended ?? 0;
                  const failedToday = overview?.callsToday.failed ?? 0;
                  const answeredToday = overview?.callsToday.answered ?? 0;
                  const canCall =
                    healthOk && broken.length === 0 && suspended === 0
                      ? answeredToday > 0 || (overview?.callsToday.total ?? 0) === 0
                        ? "Maybe — SIP/provider must still be healthy"
                        : "Degraded — check failed calls"
                      : "Blocked or degraded";
                  return (
                    <>
                      <article className={styles.commandCard} data-tone={broken.length ? "bad" : "ok"}>
                        <strong>Broken</strong>
                        <span className={styles.commandValue}>{broken.length}</span>
                        <span className={styles.muted}>
                          {broken.length
                            ? broken.map((c) => c.name).join(", ")
                            : health
                              ? "No failing health components"
                              : "Health not loaded"}
                        </span>
                      </article>
                      <article className={styles.commandCard} data-tone={lowBal || suspended || failedToday ? "warn" : "ok"}>
                        <strong>Affected</strong>
                        <span className={styles.commandValue}>{lowBal + suspended}</span>
                        <span className={styles.muted}>
                          {lowBal} low-balance · {suspended} suspended · {failedToday} failed calls today
                        </span>
                      </article>
                      <article className={styles.commandCard} data-tone={healthOk ? "ok" : "warn"}>
                        <strong>Can call?</strong>
                        <span className={styles.commandValue}>{healthOk ? "Check trunk" : "No"}</span>
                        <span className={styles.muted}>{canCall}. Use Doctor / Integrations for SIP.</span>
                      </article>
                      <article className={styles.commandCard} data-tone="ok">
                        <strong>Today</strong>
                        <span className={styles.commandValue}>{overview?.callsToday.total ?? "—"}</span>
                        <span className={styles.muted}>
                          {answeredToday} answered · maintenance {platformSettings?.maintenanceMode ? "ON" : "off"}
                        </span>
                      </article>
                    </>
                  );
                })()}
              </div>
            </div>
          </section>

          <div className={shared.compactStats}>
            <article className={shared.compactStat}>
              <span className={shared.compactStatValue}>{overview?.customers.active ?? "—"}</span>
              <span className={shared.compactStatLabel}>Active customers</span>
            </article>
            <article className={shared.compactStat}>
              <span className={shared.compactStatValue}>{overview?.users.agents ?? "—"}</span>
              <span className={shared.compactStatLabel}>Agents</span>
            </article>
            <article className={shared.compactStat}>
              <span className={shared.compactStatValue}>{overview?.callsToday.total ?? "—"}</span>
              <span className={shared.compactStatLabel}>Calls today</span>
            </article>
            <article className={shared.compactStat}>
              <span className={shared.compactStatValue}>
                €{(((overview?.wallet.totalBalanceCents ?? 0) / 100)).toFixed(2)}
              </span>
              <span className={shared.compactStatLabel}>Total wallets</span>
            </article>
            <article className={shared.compactStat}>
              <span className={shared.compactStatValue}>
                €{(((overview?.revenueTodayCents ?? 0) / 100)).toFixed(2)}
              </span>
              <span className={shared.compactStatLabel}>Charged today</span>
            </article>
            <article className={shared.compactStat}>
              <span className={shared.compactStatValue}>{overview?.customers.suspended ?? "—"}</span>
              <span className={shared.compactStatLabel}>Suspended</span>
            </article>
          </div>
          <div className={shared.cardGrid}>
            <article className={shared.panel}>
              <div className={shared.panelHead}><span className={shared.panelHeadTitle}>Low balance customers</span></div>
              <div className={shared.panelBody}>
                {!overview?.wallet.lowBalance?.length ? (
                  <p className={styles.muted}>None below threshold.</p>
                ) : (
                  overview.wallet.lowBalance.map((c) => (
                    <div key={c.name} className={styles.muted}>
                      {c.name}: €{(c.balanceCents / 100).toFixed(2)}
                    </div>
                  ))
                )}
              </div>
            </article>
            <article className={shared.panel}>
              <div className={shared.panelHead}><span className={shared.panelHeadTitle}>Recently created users</span></div>
              <div className={shared.panelBody}>
                {(overview?.recentUsers ?? []).map((u) => (
                  <div key={u.email} className={styles.muted}>
                    {u.name} · {u.role} · {u.organization?.name ?? "platform"}
                  </div>
                ))}
              </div>
            </article>
            <article className={shared.panel}>
              <div className={shared.panelHead}><span className={shared.panelHeadTitle}>Recent billing</span></div>
              <div className={shared.panelBody}>
                {(overview?.recentBilling ?? []).map((b, i) => (
                  <div key={`${b.type}-${i}`} className={styles.muted}>
                    {b.organizationName}: {b.type} €{(b.amountCents / 100).toFixed(2)}
                  </div>
                ))}
              </div>
            </article>
          </div>
          <p className={styles.muted}>
            Create customers on Clients, create admins/agents on Users, manage rates on Rates, top up wallets on Clients.
          </p>
        </>
      )}

      {tab === "approvals" && (
        <>
          {pending.length === 0 ? (
            <div className={shared.emptyState}>
              <p>{p.noPending}</p>
            </div>
          ) : (
            pending.map((reg) => (
              <article key={reg.id} className={styles.card}>
                <header className={styles.cardHead}>
                  <div>
                    <strong>{reg.organization?.name ?? reg.name}</strong>
                    <div className={styles.muted}>{reg.email}</div>
                    <div className={styles.muted}>{p.registeredAt}: {new Date(reg.createdAt).toLocaleString()}</div>
                  </div>
                  <div className={styles.cardActions}>
                    <button type="button" className={shared.btnPrimary} onClick={() => void approve(reg.id)}>
                      {p.approve}
                    </button>
                    <button type="button" className={shared.btnDanger} onClick={() => setRejectId(reg.id)}>
                      {p.reject}
                    </button>
                  </div>
                </header>
                <dl className={styles.detailGrid}>
                  {profileFields(reg).map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {rejectId === reg.id ? (
                  <div className={styles.rejectBox}>
                    <textarea
                      className={styles.textarea}
                      placeholder={p.rejectReasonPlaceholder}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={2}
                    />
                    <div className={styles.cardActions}>
                      <button type="button" className={shared.btnDanger} onClick={() => void reject(reg.id)}>
                        {p.confirmReject}
                      </button>
                      <button type="button" className={shared.btnSecondary} onClick={() => setRejectId(null)}>
                        {dict.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </>
      )}

      {tab === "clients" && (
        <>
          <section className={shared.panel}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>{p.createTenant}</span>
            </div>
            <div className={shared.panelBody}>
              <form className={styles.formGrid} onSubmit={createTenant}>
                <label>{p.formName}<input className={shared.input} value={tenantForm.name} onChange={(e) => setTenantForm({ ...tenantForm, name: e.target.value })} required /></label>
                <label>{p.formSlug}<input className={shared.input} value={tenantForm.slug} onChange={(e) => setTenantForm({ ...tenantForm, slug: e.target.value.toLowerCase() })} required pattern="[a-z0-9-]+" /></label>
                <label>{p.formPlan}
                  <select className={shared.input} value={tenantForm.planCode} onChange={(e) => setTenantForm({ ...tenantForm, planCode: e.target.value })}>
                    <option value="starter">Starter</option>
                    <option value="growth">Growth</option>
                    <option value="scale">Scale</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </label>
                <label>Billing mode
                  <select className={shared.input} value={tenantForm.billingMode} onChange={(e) => setTenantForm({ ...tenantForm, billingMode: e.target.value })}>
                    <option value="hybrid">Hybrid</option>
                    <option value="pay_per_use">Pay per use</option>
                    <option value="prepaid">Prepaid</option>
                    <option value="subscription">Subscription</option>
                  </select>
                </label>
                <label>Kind
                  <select
                    className={shared.input}
                    value={tenantForm.orgKind}
                    onChange={(e) =>
                      setTenantForm({
                        ...tenantForm,
                        orgKind: e.target.value,
                        parentOrganizationId: e.target.value === "reseller" ? "" : tenantForm.parentOrganizationId,
                      })
                    }
                  >
                    <option value="customer">Customer</option>
                    <option value="reseller">Reseller</option>
                  </select>
                </label>
                <label>Reseller parent
                  <select
                    className={shared.input}
                    value={tenantForm.parentOrganizationId}
                    disabled={tenantForm.orgKind === "reseller"}
                    onChange={(e) => setTenantForm({ ...tenantForm, parentOrganizationId: e.target.value })}
                  >
                    <option value="">None (direct)</option>
                    {orgs
                      .filter((o) => o.orgKind === "reseller")
                      .map((o) => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                  </select>
                </label>
                <label>Initial balance (€)
                  <input
                    className={shared.input}
                    type="number"
                    min={0}
                    step={1}
                    value={tenantForm.initialBalanceCents / 100}
                    onChange={(e) =>
                      setTenantForm({
                        ...tenantForm,
                        initialBalanceCents: Math.round(Number(e.target.value || 0) * 100),
                      })
                    }
                  />
                </label>
                <label>{p.formAdminName}<input className={shared.input} value={tenantForm.adminName} onChange={(e) => setTenantForm({ ...tenantForm, adminName: e.target.value })} required /></label>
                <label>{p.formAdminEmail}<input className={shared.input} type="email" value={tenantForm.adminEmail} onChange={(e) => setTenantForm({ ...tenantForm, adminEmail: e.target.value })} required /></label>
                <label>{p.formAdminPassword}<input className={shared.input} type="text" value={tenantForm.adminPassword} onChange={(e) => setTenantForm({ ...tenantForm, adminPassword: e.target.value })} required minLength={8} /></label>
                <button type="submit" className={`${shared.btnPrimary} ${styles.formSubmit}`}>{dict.common.create}</button>
              </form>
            </div>
          </section>

          <section className={shared.panel}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>Wallet — Add / Deduct / Bonus</span>
            </div>
            <div className={shared.panelBody}>
              <form className={styles.formGrid} onSubmit={(e) => void submitWallet(e)}>
                <label>
                  Customer
                  <select
                    className={shared.input}
                    value={walletForm.organizationId}
                    onChange={(e) => setWalletForm({ ...walletForm, organizationId: e.target.value })}
                    required
                  >
                    <option value="">Select customer…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} (€{((o.walletBalanceCents ?? 0) / 100).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Action
                  <select
                    className={shared.input}
                    value={walletForm.mode}
                    onChange={(e) =>
                      setWalletForm({
                        ...walletForm,
                        mode: e.target.value as "topup" | "deduct" | "bonus",
                      })
                    }
                  >
                    <option value="topup">+ Add balance</option>
                    <option value="deduct">− Deduct balance</option>
                    <option value="bonus">+ Bonus credit</option>
                  </select>
                </label>
                <label>
                  Amount (EUR)
                  <input
                    className={shared.input}
                    type="number"
                    min={0.01}
                    step={0.01}
                    value={walletForm.amountEuros}
                    onChange={(e) => setWalletForm({ ...walletForm, amountEuros: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Reason (required)
                  <input
                    className={shared.input}
                    value={walletForm.reason}
                    onChange={(e) => setWalletForm({ ...walletForm, reason: e.target.value })}
                    required
                    minLength={3}
                  />
                </label>
                <button type="submit" className={`${shared.btnPrimary} ${styles.formSubmit}`}>
                  Confirm wallet change
                </button>
              </form>
            </div>
          </section>

          <section className={shared.panel}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>Grant package minutes / override quota</span>
            </div>
            <div className={shared.panelBody}>
              <form
                className={styles.formGrid}
                onSubmit={(e) => {
                  e.preventDefault();
                  void (async () => {
                    if (!packageForm.organizationId) return;
                    const res = await fetch(`${API}/platform/organizations/${packageForm.organizationId}/packages`, {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({
                        label: packageForm.label,
                        minutes: Number(packageForm.minutes),
                        destinationScope: packageForm.destinationScope,
                      }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok) setError(json?.error?.message ?? "Package grant failed");
                    else setMessage(`Granted ${packageForm.minutes} package minutes`);
                  })();
                }}
              >
                <label>
                  Customer
                  <select
                    className={shared.input}
                    value={packageForm.organizationId}
                    onChange={(e) => setPackageForm({ ...packageForm, organizationId: e.target.value })}
                    required
                  >
                    <option value="">Select…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                </label>
                <label>Label<input className={shared.input} value={packageForm.label} onChange={(e) => setPackageForm({ ...packageForm, label: e.target.value })} /></label>
                <label>Minutes<input className={shared.input} type="number" value={packageForm.minutes} onChange={(e) => setPackageForm({ ...packageForm, minutes: e.target.value })} /></label>
                <label>Prefix scope<input className={shared.input} value={packageForm.destinationScope} onChange={(e) => setPackageForm({ ...packageForm, destinationScope: e.target.value })} placeholder="33 or empty=any" /></label>
                <button type="submit" className={shared.btnPrimary}>Grant package minutes</button>
              </form>
              <form
                className={styles.formGrid}
                style={{ marginTop: 16 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void (async () => {
                    if (!quotaForm.organizationId) return;
                    const res = await fetch(`${API}/platform/organizations/${quotaForm.organizationId}/quotas`, {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({
                        resource: quotaForm.resource,
                        limitValue: Number(quotaForm.limitValue),
                      }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok) setError(json?.error?.message ?? "Quota override failed");
                    else setMessage(`Quota ${quotaForm.resource} set to ${quotaForm.limitValue}`);
                  })();
                }}
              >
                <label>
                  Customer
                  <select
                    className={shared.input}
                    value={quotaForm.organizationId}
                    onChange={(e) => setQuotaForm({ ...quotaForm, organizationId: e.target.value })}
                    required
                  >
                    <option value="">Select…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Resource
                  <select className={shared.input} value={quotaForm.resource} onChange={(e) => setQuotaForm({ ...quotaForm, resource: e.target.value })}>
                    <option value="agents">agents</option>
                    <option value="admins">admins</option>
                    <option value="managers">managers</option>
                    <option value="campaigns">campaigns</option>
                    <option value="concurrent_calls">concurrent_calls</option>
                    <option value="seats">seats</option>
                  </select>
                </label>
                <label>Limit (-1 = unlimited)<input className={shared.input} type="number" value={quotaForm.limitValue} onChange={(e) => setQuotaForm({ ...quotaForm, limitValue: e.target.value })} /></label>
                <button type="submit" className={shared.btnPrimary}>Set quota override</button>
              </form>
              <form
                className={styles.formGrid}
                style={{ marginTop: 16 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void (async () => {
                    if (!spendForm.organizationId) return;
                    const daily =
                      spendForm.dailyEuros.trim() === ""
                        ? null
                        : Math.round(Number(spendForm.dailyEuros) * 100);
                    const monthly =
                      spendForm.monthlyEuros.trim() === ""
                        ? null
                        : Math.round(Number(spendForm.monthlyEuros) * 100);
                    const res = await fetch(
                      `${API}/platform/organizations/${spendForm.organizationId}`,
                      {
                        method: "PATCH",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({
                          dailySpendLimitCents: Number.isFinite(daily as number) ? daily : null,
                          monthlySpendLimitCents: Number.isFinite(monthly as number) ? monthly : null,
                        }),
                      },
                    );
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok) setError(json?.error?.message ?? "Spend limit update failed");
                    else {
                      setMessage("Spend limits updated (empty field = unlimited).");
                      await loadOrgs();
                    }
                  })();
                }}
              >
                <label>
                  Customer
                  <select
                    className={shared.input}
                    value={spendForm.organizationId}
                    onChange={(e) => {
                      const id = e.target.value;
                      const org = orgs.find((o) => o.id === id);
                      setSpendForm({
                        organizationId: id,
                        dailyEuros:
                          org?.dailySpendLimitCents != null
                            ? String(org.dailySpendLimitCents / 100)
                            : "",
                        monthlyEuros:
                          org?.monthlySpendLimitCents != null
                            ? String(org.monthlySpendLimitCents / 100)
                            : "",
                      });
                    }}
                    required
                  >
                    <option value="">Select…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Daily spend limit (€, blank=unlimited)
                  <input
                    className={shared.input}
                    type="number"
                    min="0"
                    step="0.01"
                    value={spendForm.dailyEuros}
                    onChange={(e) => setSpendForm({ ...spendForm, dailyEuros: e.target.value })}
                  />
                </label>
                <label>
                  Monthly spend limit (€, blank=unlimited)
                  <input
                    className={shared.input}
                    type="number"
                    min="0"
                    step="0.01"
                    value={spendForm.monthlyEuros}
                    onChange={(e) => setSpendForm({ ...spendForm, monthlyEuros: e.target.value })}
                  />
                </label>
                <button type="submit" className={shared.btnPrimary}>Save spend limits</button>
              </form>
            </div>
          </section>

          <div className={shared.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{p.colOrg}</th>
                  <th>Kind</th>
                  <th>Parent</th>
                  <th>{p.colPlan}</th>
                  <th>Billing</th>
                  <th>Wallet</th>
                  <th>{p.colUsers}</th>
                  <th>{p.colLeads}</th>
                  <th>{p.colStatus}</th>
                  <th>{p.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {orgs.length === 0 ? (
                  <tr>
                    <td colSpan={10}>
                      <div className={shared.emptyState}>
                        <p>No customers yet</p>
                        <p className={styles.muted}>Use Create Customer above to provision the first organization and admin.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  orgs.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <strong>{o.name}</strong>
                        <div className={styles.muted}>{o.slug}</div>
                        {o.orgKind === "reseller" ? (
                          <div className={styles.muted}>{o.childCount ?? 0} child orgs</div>
                        ) : null}
                      </td>
                      <td>{o.orgKind ?? "customer"}</td>
                      <td>
                        {o.orgKind === "reseller" ? (
                          "—"
                        ) : (
                          <select
                            className={shared.input}
                            value={o.parentOrganizationId ?? ""}
                            disabled={!isReal}
                            onChange={(e) =>
                              void (async () => {
                                const res = await fetch(`${API}/platform/organizations/${o.id}`, {
                                  method: "PATCH",
                                  headers: { "content-type": "application/json" },
                                  body: JSON.stringify({
                                    parentOrganizationId: e.target.value || null,
                                  }),
                                });
                                const json = await res.json().catch(() => ({}));
                                if (!res.ok) {
                                  setError(json?.error?.message ?? "Parent update failed");
                                  return;
                                }
                                await loadOrgs();
                              })()
                            }
                          >
                            <option value="">Direct</option>
                            {orgs
                              .filter((r) => r.orgKind === "reseller" && r.id !== o.id)
                              .map((r) => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                              ))}
                          </select>
                        )}
                      </td>
                      <td>{o.planCode ?? "—"}</td>
                      <td>{o.billingMode ?? "hybrid"}</td>
                      <td>€{((o.walletBalanceCents ?? 0) / 100).toFixed(2)}</td>
                      <td>{o.userCount}</td>
                      <td>{o.leadCount}</td>
                      <td><span className={o.manualSuspend ? styles.badgeWarn : styles.badgeOk}>{o.manualSuspend ? p.suspended : p.active}</span></td>
                      <td>
                        <button type="button" className={shared.btnSecondary} onClick={() => void toggleSuspend(o)}>
                          {o.manualSuspend ? p.activate : p.suspend}
                        </button>
                        <button
                          type="button"
                          className={shared.btnSecondary}
                          onClick={() => setWalletForm({ ...walletForm, organizationId: o.id })}
                        >
                          Top up
                        </button>
                        {o.orgKind !== "reseller" ? (
                          <button
                            type="button"
                            className={shared.btnGhost}
                            disabled={!isReal}
                            onClick={() =>
                              void (async () => {
                                const res = await fetch(`${API}/platform/organizations/${o.id}`, {
                                  method: "PATCH",
                                  headers: { "content-type": "application/json" },
                                  body: JSON.stringify({ orgKind: "reseller", parentOrganizationId: null }),
                                });
                                if (!res.ok) {
                                  const json = await res.json().catch(() => ({}));
                                  setError(json?.error?.message ?? "Promote failed");
                                  return;
                                }
                                setMessage(`${o.name} promoted to reseller`);
                                await loadOrgs();
                              })()
                            }
                          >
                            Make reseller
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "billing" && (
        <section className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Billing approvals</span>
          </div>
          <div className={shared.panelBody}>
            <p style={{ marginTop: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
              Stripe/bank payments never credit wallets or activate plans automatically. Approve here after you confirm payment.
            </p>
            {!billingApprovals.length ? (
              <p style={{ color: "var(--muted)" }}>No pending or awaiting-approval requests.</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={shared.table}>
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Customer</th>
                      <th>Kind</th>
                      <th>Amount / Plan</th>
                      <th>Status</th>
                      <th>Note</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {billingApprovals.map((row) => (
                      <tr key={row.id}>
                        <td>{new Date(row.createdAt).toLocaleString()}</td>
                        <td>{row.organization?.name ?? row.organizationId}</td>
                        <td>{row.kind}</td>
                        <td>
                          {row.kind === "wallet_topup"
                            ? `€${((row.amountCents ?? 0) / 100).toFixed(2)}`
                            : row.planCode ?? "—"}
                        </td>
                        <td>{row.status}</td>
                        <td>{row.note ?? row.paymentRef ?? "—"}</td>
                        <td>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {row.status === "pending" ? (
                              <button type="button" className={shared.btnGhost} onClick={() => void actBillingApproval(row.id, "mark-paid")}>
                                Mark paid
                              </button>
                            ) : null}
                            {row.status === "pending" || row.status === "awaiting_approval" ? (
                              <>
                                <button type="button" className={shared.btnPrimary} onClick={() => void actBillingApproval(row.id, "approve")}>
                                  Approve
                                </button>
                                <button type="button" className={shared.btnGhost} onClick={() => void actBillingApproval(row.id, "reject")}>
                                  Reject
                                </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "users" && (
        <>
          <section className={shared.panel}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>+ Create User / Admin / Agent / Supervisor</span>
            </div>
            <div className={shared.panelBody}>
              <div className={shared.toolbar} style={{ marginBottom: 12 }}>
                {(["TENANT_ADMIN", "SUPERVISOR", "AGENT", "VIEWER"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={createUserForm.role === r ? shared.chipActive : shared.chip}
                    onClick={() => setCreateUserForm({ ...createUserForm, role: r })}
                  >
                    {r === "TENANT_ADMIN"
                      ? "+ Create Customer Admin"
                      : r === "SUPERVISOR"
                        ? "+ Create Supervisor"
                        : r === "VIEWER"
                          ? "+ Create Viewer"
                          : "+ Create Agent"}
                  </button>
                ))}
              </div>
              <form className={styles.formGrid} onSubmit={(e) => void createPlatformUser(e)}>
                <label>
                  Customer
                  <select
                    className={shared.input}
                    value={createUserForm.organizationId}
                    onChange={(e) => setCreateUserForm({ ...createUserForm, organizationId: e.target.value })}
                    required
                  >
                    <option value="">Select customer…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                </label>
                <label>Name<input className={shared.input} value={createUserForm.name} onChange={(e) => setCreateUserForm({ ...createUserForm, name: e.target.value })} required /></label>
                <label>Email<input className={shared.input} type="email" value={createUserForm.email} onChange={(e) => setCreateUserForm({ ...createUserForm, email: e.target.value })} required /></label>
                <label>Password<input className={shared.input} type="text" value={createUserForm.password} onChange={(e) => setCreateUserForm({ ...createUserForm, password: e.target.value })} required minLength={8} /></label>
                <button type="submit" className={`${shared.btnPrimary} ${styles.formSubmit}`}>Create {createUserForm.role}</button>
              </form>
            </div>
          </section>
          <div className={shared.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{p.colUserName}</th>
                <th>{p.colEmail}</th>
                <th>{p.colRole}</th>
                <th>{p.colOrg}</th>
                <th>{p.colRegStatus}</th>
                <th>{p.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className={shared.emptyState}>
                      <p>No users yet</p>
                    </div>
                  </td>
                </tr>
              ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.role}</td>
                  <td>{u.organization?.name ?? "—"}</td>
                  <td>{u.registrationStatus}{!u.active ? ` (${p.inactive})` : ""}</td>
                  <td>
                    <button
                      type="button"
                      className={shared.btnSecondary}
                      onClick={() => {
                        setEditUser(u);
                        setEditEmail(u.email);
                        setEditName(u.name);
                        setEditRole(u.role);
                        setResetPassword("");
                        setGeneratedPassword(null);
                      }}
                    >
                      {p.manage}
                    </button>
                    <button
                      type="button"
                      className={shared.btnSecondary}
                      onClick={() =>
                        void (async () => {
                          const res = await fetch(`${API}/platform/users/${u.id}`, {
                            method: "PATCH",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({ active: !u.active }),
                          });
                          if (!res.ok) setError("Failed to update user status");
                          else {
                            setMessage(u.active ? "User suspended" : "User activated");
                            await loadUsers();
                          }
                        })()
                      }
                    >
                      {u.active ? "Suspend" : "Activate"}
                    </button>
                    <button
                      type="button"
                      className={shared.btnSecondary}
                      onClick={() =>
                        void (async () => {
                          if (
                            !window.confirm(
                              `Enter support mode as ${u.email}? This is audited. Session expires in 20 minutes.`,
                            )
                          ) {
                            return;
                          }
                          const res = await fetch(`${API}/platform/users/${u.id}/impersonate`, {
                            method: "POST",
                          });
                          const json = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            setError(json?.error?.message ?? "Impersonation failed");
                            return;
                          }
                          const data = json.data as {
                            accessToken: string;
                            user: { role: string; email: string };
                          };
                          const sess = await fetch("/api/auth/support-session", {
                            method: "POST",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({
                              accessToken: data.accessToken,
                              role: data.user.role,
                              targetEmail: data.user.email,
                            }),
                          });
                          if (!sess.ok) {
                            setError("Could not start support session cookies");
                            return;
                          }
                          window.location.href = "/app";
                        })()
                      }
                    >
                      Support login
                    </button>
                    <button
                      type="button"
                      className={shared.btnSecondary}
                      onClick={() =>
                        void (async () => {
                          const res = await fetch(`${API}/platform/users/${u.id}/force-logout`, {
                            method: "POST",
                          });
                          if (!res.ok) setError("Force logout failed");
                          else setMessage(`Forced logout for ${u.email}`);
                        })()
                      }
                    >
                      Force logout
                    </button>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
          </div>
        </>
      )}

      {tab === "rates" && (
        <>
          <section className={shared.panel}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>+ Add destination rate</span>
            </div>
            <div className={shared.panelBody}>
              <form
                className={styles.formGrid}
                onSubmit={(e) => {
                  e.preventDefault();
                  void (async () => {
                    const res = await fetch(`${API}/rates`, {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({
                        prefix: rateForm.prefix,
                        country: rateForm.country || null,
                        destinationType: rateForm.destinationType,
                        sellMilliCentsPerMinute: Number(rateForm.sellMilliCentsPerMinute),
                        buyMilliCentsPerMinute: Number(rateForm.buyMilliCentsPerMinute),
                      }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok) setError(json?.error?.message ?? "Create rate failed");
                    else {
                      setMessage("Rate created");
                      await loadRates();
                    }
                  })();
                }}
              >
                <label>Prefix<input className={shared.input} value={rateForm.prefix} onChange={(e) => setRateForm({ ...rateForm, prefix: e.target.value })} required /></label>
                <label>Country<input className={shared.input} value={rateForm.country} onChange={(e) => setRateForm({ ...rateForm, country: e.target.value })} /></label>
                <label>
                  Type
                  <select className={shared.input} value={rateForm.destinationType} onChange={(e) => setRateForm({ ...rateForm, destinationType: e.target.value })}>
                    <option value="fixed">fixed</option>
                    <option value="mobile">mobile</option>
                    <option value="other">other</option>
                  </select>
                </label>
                <label>Sell milli-cents/min<input className={shared.input} value={rateForm.sellMilliCentsPerMinute} onChange={(e) => setRateForm({ ...rateForm, sellMilliCentsPerMinute: e.target.value })} /></label>
                <label>Buy milli-cents/min<input className={shared.input} value={rateForm.buyMilliCentsPerMinute} onChange={(e) => setRateForm({ ...rateForm, buyMilliCentsPerMinute: e.target.value })} /></label>
                <button type="submit" className={shared.btnPrimary}>Add rate</button>
              </form>
              <p className={styles.muted}>900 milli-cents/min = €0.009/min. Longest prefix wins.</p>
            </div>
          </section>
          <div className={shared.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Prefix</th>
                  <th>Country</th>
                  <th>Type</th>
                  <th>Sell €/min</th>
                  <th>Buy €/min</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rates.length === 0 ? (
                  <tr><td colSpan={7}><div className={shared.emptyState}><p>No rates configured</p></div></td></tr>
                ) : (
                  rates.map((r) => (
                    <tr key={r.id}>
                      <td>{r.prefix}</td>
                      <td>{r.country ?? "—"}</td>
                      <td>{r.destinationType}</td>
                      <td>{(r.sellMilliCentsPerMinute / 100000).toFixed(4)}</td>
                      <td>{(r.buyMilliCentsPerMinute / 100000).toFixed(4)}</td>
                      <td>{r.enabled ? "on" : "off"}</td>
                      <td>
                        <button
                          type="button"
                          className={shared.btnDanger}
                          onClick={() =>
                            void (async () => {
                              const res = await fetch(`${API}/rates/${r.id}`, { method: "DELETE" });
                              if (!res.ok) setError("Delete failed");
                              else await loadRates();
                            })()
                          }
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "support" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.tabSupport}</span></div>
          <div className={shared.panelBody}>
            {supportTickets.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No tenant support tickets yet." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{p.fieldCompany}</th>
                      <th>Subject</th>
                      <th>{p.colEmail}</th>
                      <th>{p.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supportTickets.map((t) => (
                      <tr key={t.id}>
                        <td>{t.organizationName}</td>
                        <td>{t.subject}</td>
                        <td>{t.contactEmail}</td>
                        <td>{t.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "providers" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Provider catalog</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Available integration adapters. Assign a SIP trunk to a customer to clone platform
              credentials into that tenant (secrets stay server-side).
            </p>

            {isReal ? (
              <form
                style={{ display: "grid", gap: "0.65rem", maxWidth: "28rem", marginBottom: "1.25rem" }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void (async () => {
                    if (!trunkAssign.organizationId || !trunkAssign.definitionId) return;
                    setError("");
                    setMessage("");
                    const res = await fetch(
                      `${API}/admin/integrations/${encodeURIComponent(trunkAssign.definitionId)}/assign`,
                      {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({
                          organizationId: trunkAssign.organizationId,
                          enabled: true,
                        }),
                      },
                    );
                    if (!res.ok) {
                      const json = await res.json().catch(() => null);
                      setError(json?.error?.message ?? "Trunk assign failed");
                      return;
                    }
                    setMessage("SIP trunk assigned to customer.");
                    await loadProviders();
                  })();
                }}
              >
                <label>
                  <span className={styles.muted}>Customer</span>
                  <select
                    className={shared.input}
                    value={trunkAssign.organizationId}
                    onChange={(e) => setTrunkAssign((s) => ({ ...s, organizationId: e.target.value }))}
                    required
                  >
                    <option value="">Select organization…</option>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={styles.muted}>SIP provider</span>
                  <select
                    className={shared.input}
                    value={trunkAssign.definitionId}
                    onChange={(e) => setTrunkAssign((s) => ({ ...s, definitionId: e.target.value }))}
                  >
                    {providers
                      .filter((prov) => prov.id.startsWith("sip."))
                      .map((prov) => (
                        <option key={prov.id} value={prov.id}>
                          {prov.name} ({prov.id})
                        </option>
                      ))}
                  </select>
                </label>
                <button type="submit" className={shared.btnPrimary}>
                  Assign trunk to customer
                </button>
              </form>
            ) : null}

            {assignedTrunks.length > 0 ? (
              <div className={shared.tableScroll} style={{ marginBottom: "1.25rem" }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Config ID</th>
                      <th>Provider</th>
                      <th>Organization</th>
                      <th>Enabled</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignedTrunks.map((t) => (
                      <tr key={t.id}>
                        <td><code>{t.id}</code></td>
                        <td>{t.definitionId}</td>
                        <td>{orgs.find((o) => o.id === t.organizationId)?.name ?? t.organizationId}</td>
                        <td>{t.enabled ? "yes" : "no"}</td>
                        <td>{t.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {providers.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No providers returned by the catalog." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>Category</th>
                      <th>Adapter</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {providers.map((provider) => (
                      <tr key={provider.id}>
                        <td><strong>{provider.name}</strong><div className={styles.muted}>{provider.id}</div></td>
                        <td>{provider.category}</td>
                        <td>
                          <span className={provider.adapterImplemented ? styles.badgeOk : styles.badgeWarn}>
                            {provider.adapterImplemented ? "Implemented" : "Pending"}
                          </span>
                        </td>
                        <td>{provider.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "flags" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Feature flags</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Global toggles enforced on the server (API keys, webhooks, bulk import, sales CRM).
              Org overrides available via API.
            </p>
            {featureFlags.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No flags loaded." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Description</th>
                      <th>Enabled</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {featureFlags.map((f) => (
                      <tr key={f.key}>
                        <td><code>{f.key}</code></td>
                        <td>{f.description ?? "—"}</td>
                        <td>{f.enabled ? "on" : "off"}</td>
                        <td>
                          <button
                            type="button"
                            className={shared.btnSecondary}
                            disabled={!isReal}
                            onClick={() =>
                              void (async () => {
                                const res = await fetch(`${API}/feature-flags/${encodeURIComponent(f.key)}`, {
                                  method: "PATCH",
                                  headers: { "content-type": "application/json" },
                                  body: JSON.stringify({ enabled: !f.enabled }),
                                });
                                if (!res.ok) {
                                  const json = await res.json().catch(() => ({}));
                                  setError(json?.error?.message ?? "Flag update failed");
                                  return;
                                }
                                setMessage(`Flag ${f.key} → ${!f.enabled ? "on" : "off"}`);
                                await loadFlags();
                              })()
                            }
                          >
                            {f.enabled ? "Disable" : "Enable"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Platform settings</span>
          </div>
          <div className={shared.panelBody} style={{ display: "grid", gap: "0.85rem", maxWidth: "36rem" }}>
            <p className={styles.muted}>
              Maintenance mode blocks tenant/agent login, refresh, API keys, and authenticated API calls.
              Platform super admins can still sign in to turn it off.
            </p>
            {!platformSettings ? (
              <p className={styles.muted}>{isReal ? "Loading…" : p.demoModeBanner}</p>
            ) : (
              <>
                <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <input
                    type="checkbox"
                    checked={platformSettings.maintenanceMode}
                    disabled={!isReal}
                    onChange={(e) =>
                      setPlatformSettings({ ...platformSettings, maintenanceMode: e.target.checked })
                    }
                  />
                  <span>Maintenance mode {platformSettings.maintenanceMode ? "(ON)" : "(off)"}</span>
                </label>
                <label>
                  <span className={styles.muted}>Message shown on login</span>
                  <textarea
                    className={shared.input}
                    rows={3}
                    value={settingsMessageDraft}
                    disabled={!isReal}
                    onChange={(e) => setSettingsMessageDraft(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className={shared.btnPrimary}
                  disabled={!isReal}
                  onClick={() =>
                    void (async () => {
                      const res = await fetch(`${API}/platform/settings`, {
                        method: "PATCH",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({
                          maintenanceMode: platformSettings.maintenanceMode,
                          maintenanceMessage: settingsMessageDraft,
                        }),
                      });
                      const json = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setError(json?.error?.message ?? "Settings update failed");
                        return;
                      }
                      setPlatformSettings(json.data);
                      setSettingsMessageDraft(json.data.maintenanceMessage);
                      setMessage(
                        json.data.maintenanceMode
                          ? "Maintenance mode enabled — tenants are locked out"
                          : "Maintenance mode disabled",
                      );
                    })()
                  }
                >
                  Save settings
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "vouchers" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Vouchers</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Issue promo codes that credit a tenant wallet on redeem. Ledger entry type BONUS; one redeem per org.
            </p>
            <div className={shared.formGrid} style={{ marginBottom: 16 }}>
              <label>
                Code
                <input
                  value={voucherForm.code}
                  onChange={(e) => setVoucherForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="WELCOME10"
                />
              </label>
              <label>
                Credit (€)
                <input
                  value={voucherForm.creditEuros}
                  onChange={(e) => setVoucherForm((f) => ({ ...f, creditEuros: e.target.value }))}
                />
              </label>
              <label>
                Max redemptions
                <input
                  value={voucherForm.maxRedemptions}
                  onChange={(e) => setVoucherForm((f) => ({ ...f, maxRedemptions: e.target.value }))}
                />
              </label>
              <label>
                Expires
                <input
                  type="date"
                  value={voucherForm.expiresAt}
                  onChange={(e) => setVoucherForm((f) => ({ ...f, expiresAt: e.target.value }))}
                />
              </label>
              <label>
                Org lock (optional)
                <select
                  value={voucherForm.organizationId}
                  onChange={(e) => setVoucherForm((f) => ({ ...f, organizationId: e.target.value }))}
                >
                  <option value="">Any organization</option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Description
                <input
                  value={voucherForm.description}
                  onChange={(e) => setVoucherForm((f) => ({ ...f, description: e.target.value }))}
                />
              </label>
            </div>
            <button
              type="button"
              className={shared.btnPrimary}
              disabled={!isReal}
              onClick={() =>
                void (async () => {
                  const euros = Number(voucherForm.creditEuros);
                  if (!voucherForm.code || !Number.isFinite(euros) || euros <= 0) {
                    setError("Code and positive credit required");
                    return;
                  }
                  const res = await fetch(`${API}/vouchers`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      code: voucherForm.code,
                      creditCents: Math.round(euros * 100),
                      maxRedemptions: Number(voucherForm.maxRedemptions) || 1,
                      expiresAt: voucherForm.expiresAt || null,
                      organizationId: voucherForm.organizationId || null,
                      description: voucherForm.description || null,
                    }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    setError(json?.error?.message ?? "Create voucher failed");
                    return;
                  }
                  setMessage(`Voucher ${json.data?.code ?? voucherForm.code} created`);
                  setVoucherForm({ code: "", creditEuros: "10", maxRedemptions: "1", expiresAt: "", organizationId: "", description: "" });
                  await loadVouchers();
                })()
              }
            >
              Issue voucher
            </button>
            {vouchers.length === 0 ? (
              <p className={styles.muted} style={{ marginTop: 16 }}>{isReal ? "No vouchers yet." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll} style={{ marginTop: 16 }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Credit</th>
                      <th>Uses</th>
                      <th>Status</th>
                      <th>Expires</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {vouchers.map((v) => (
                      <tr key={v.id}>
                        <td><code>{v.code}</code></td>
                        <td>€{(v.creditCents / 100).toFixed(2)}</td>
                        <td>{v.redemptionCount}/{v.maxRedemptions}</td>
                        <td>{v.status}</td>
                        <td>{v.expiresAt ? new Date(v.expiresAt).toLocaleDateString() : "—"}</td>
                        <td>
                          {v.status === "active" || v.status === "disabled" ? (
                            <button
                              type="button"
                              className={shared.btnSecondary}
                              disabled={!isReal}
                              onClick={() =>
                                void (async () => {
                                  const next = v.status === "active" ? "disabled" : "active";
                                  const res = await fetch(`${API}/vouchers/${v.id}/status`, {
                                    method: "PATCH",
                                    headers: { "content-type": "application/json" },
                                    body: JSON.stringify({ status: next }),
                                  });
                                  if (!res.ok) {
                                    const json = await res.json().catch(() => ({}));
                                    setError(json?.error?.message ?? "Status update failed");
                                    return;
                                  }
                                  await loadVouchers();
                                })()
                              }
                            >
                              {v.status === "active" ? "Disable" : "Enable"}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "invoices" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Invoices</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Statements from wallet usage + optional plan fee. Does not move money — wallet remains source of truth.
            </p>
            <div className={shared.formGrid} style={{ marginBottom: 16 }}>
              <label>
                Organization
                <select
                  value={invoiceForm.organizationId}
                  onChange={(e) => setInvoiceForm((f) => ({ ...f, organizationId: e.target.value }))}
                >
                  <option value="">Select…</option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Period start
                <input
                  type="date"
                  value={invoiceForm.periodStart}
                  onChange={(e) => setInvoiceForm((f) => ({ ...f, periodStart: e.target.value }))}
                />
              </label>
              <label>
                Period end
                <input
                  type="date"
                  value={invoiceForm.periodEnd}
                  onChange={(e) => setInvoiceForm((f) => ({ ...f, periodEnd: e.target.value }))}
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={invoiceForm.includePlanFee}
                  onChange={(e) => setInvoiceForm((f) => ({ ...f, includePlanFee: e.target.checked }))}
                />
                Include plan fee
              </label>
            </div>
            <button
              type="button"
              className={shared.btnPrimary}
              disabled={!isReal}
              onClick={() =>
                void (async () => {
                  if (!invoiceForm.organizationId || !invoiceForm.periodStart || !invoiceForm.periodEnd) {
                    setError("Org and period required");
                    return;
                  }
                  const res = await fetch(`${API}/invoices/generate`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify(invoiceForm),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    setError(json?.error?.message ?? "Generate invoice failed");
                    return;
                  }
                  setMessage(`Invoice ${json.data?.number} created`);
                  await loadInvoices();
                })()
              }
            >
              Generate invoice
            </button>
            {invoices.length === 0 ? (
              <p className={styles.muted} style={{ marginTop: 16 }}>{isReal ? "No invoices yet." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll} style={{ marginTop: 16 }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Number</th>
                      <th>Org</th>
                      <th>Period</th>
                      <th>Usage</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td><code>{inv.number}</code></td>
                        <td>{inv.organization?.name ?? "—"}</td>
                        <td>
                          {new Date(inv.periodStart).toLocaleDateString()} –{" "}
                          {new Date(inv.periodEnd).toLocaleDateString()}
                        </td>
                        <td>€{(inv.usageCents / 100).toFixed(2)}</td>
                        <td>€{(inv.totalCents / 100).toFixed(2)}</td>
                        <td>{inv.status}</td>
                        <td>
                          {inv.status === "issued" ? (
                            <>
                              <button
                                type="button"
                                className={shared.btnSecondary}
                                disabled={!isReal}
                                onClick={() =>
                                  void (async () => {
                                    await fetch(`${API}/invoices/${inv.id}/paid`, { method: "PATCH" });
                                    await loadInvoices();
                                  })()
                                }
                              >
                                Mark paid
                              </button>{" "}
                              <button
                                type="button"
                                className={shared.btnGhost}
                                disabled={!isReal}
                                onClick={() =>
                                  void (async () => {
                                    await fetch(`${API}/invoices/${inv.id}/void`, { method: "PATCH" });
                                    await loadInvoices();
                                  })()
                                }
                              >
                                Void
                              </button>
                            </>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "health" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>System health</span>
          </div>
          <div className={shared.panelBody}>
            <p className={styles.healthNotice}>
              <strong>Health check (non-billable) — does not place a live call.</strong>
              {" "}It checks internal component availability only.
            </p>
            {!health ? (
              <p className={styles.muted}>{isReal ? "Health data is unavailable." : p.demoModeBanner}</p>
            ) : (
              <>
                <p className={styles.muted}>
                  Overall: <strong>{health.status}</strong> · version {health.version} · checked{" "}
                  {new Date(health.checkedAt).toLocaleString()}
                </p>
                <div className={shared.tableScroll}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Status</th>
                        <th>Detail</th>
                        <th>Checked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {health.components.map((component) => (
                        <tr key={component.name}>
                          <td>{component.name}</td>
                          <td>
                            <span className={component.status === "healthy" ? styles.badgeOk : styles.badgeWarn}>
                              {component.status}
                            </span>
                          </td>
                          <td>{component.detail ?? "—"}</td>
                          <td>{new Date(component.checkedAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{p.tabAudit}</span>
            {isReal ? (
              <button
                type="button"
                className={shared.btnSecondary}
                onClick={() => {
                  window.open(`${API}/audit/export.csv?limit=2000`, "_blank", "noopener,noreferrer");
                }}
              >
                {p.exportAudit}
              </button>
            ) : null}
          </div>
          <div className={shared.panelBody}>
            <p className={styles.muted}>
              Audit output is metadata-only. Integration secrets and authorization values are redacted and are not displayed here.
            </p>
            {auditLogs.length === 0 ? (
              <p className={styles.muted}>{isReal ? "No audit entries yet." : p.demoModeBanner}</p>
            ) : (
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{p.registeredAt}</th>
                      <th>{p.colEmail}</th>
                      <th>Action</th>
                      <th>Entity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{new Date(log.createdAt).toLocaleString()}</td>
                        <td>{log.userEmail}</td>
                        <td>{log.action}</td>
                        <td>{log.entityType} · {log.entityId.slice(0, 8)}…</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "profile" && (
        <div className={styles.profileGrid}>
          <section className={shared.panel}>
            <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.myProfile}</span></div>
            <div className={shared.panelBody}>
              <label className={styles.field}>{p.colUserName}
                <input className={shared.input} value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </label>
              <label className={styles.field}>{p.colEmail}
                <input className={shared.input} type="email" value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} />
              </label>
              {profile ? <p className={styles.muted}>{p.roleLabel}: {profile.role}</p> : null}
              <button type="button" className={shared.btnPrimary} onClick={() => void saveProfile()}>{dict.common.save}</button>
            </div>
          </section>
          <section className={shared.panel}>
            <div className={shared.panelHead}><span className={shared.panelHeadTitle}>{p.changePassword}</span></div>
            <div className={shared.panelBody}>
              <label className={styles.field}>{p.currentPassword}
                <input className={shared.input} type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
              </label>
              <label className={styles.field}>{p.newPassword}
                <input className={shared.input} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} />
              </label>
              <button type="button" className={shared.btnPrimary} onClick={() => void changePassword()}>{p.changePassword}</button>
            </div>
          </section>
        </div>
      )}

      {editUser ? (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setEditUser(null)}>
          <div className={styles.modal} role="dialog" aria-labelledby="edit-user-title">
            <h2 id="edit-user-title">{p.editUser}: {editUser.name}</h2>
            <label className={styles.field}>{p.colUserName}
              <input className={shared.input} value={editName} onChange={(e) => setEditName(e.target.value)} />
            </label>
            <label className={styles.field}>{p.colEmail}
              <input className={shared.input} type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </label>
            <label className={styles.field}>{p.colRole}
              <select className={shared.input} value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                <option value="TENANT_ADMIN">TENANT_ADMIN</option>
                <option value="SUPERVISOR">SUPERVISOR</option>
                <option value="AGENT">AGENT</option>
                <option value="PLATFORM_SUPER_ADMIN">PLATFORM_SUPER_ADMIN</option>
              </select>
            </label>
            <label className={styles.field}>{p.resetPassword}
              <div className={styles.passwordRow}>
                <input className={shared.input} type="text" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} minLength={8} placeholder={p.newPasswordPlaceholder} />
                <button type="button" className={shared.btnSecondary} onClick={generateTempPassword}>{p.generatePassword}</button>
              </div>
            </label>
            {generatedPassword ? <p className={styles.success}>{p.passwordSetNote.replace("{password}", generatedPassword)}</p> : null}
            <div className={styles.cardActions}>
              <button type="button" className={shared.btnPrimary} onClick={() => void saveUser()}>{dict.common.save}</button>
              <button type="button" className={shared.btnSecondary} onClick={() => setEditUser(null)}>{dict.common.cancel}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
