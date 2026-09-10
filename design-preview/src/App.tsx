import { useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "./layouts/AppShell";
import { LoginPage, PendingApprovalPage } from "./pages/AuthPages";
import { DashboardPage, LivePage, ReportsPage } from "./pages/DashboardPages";
import {
  AgentPage, AutodialerPage, BillingPage, CallbacksPage, CampaignsPage,
  CompliancePage, ErrorPage, IntegrationsPage, LeadsImportPage, LeadsPage,
  LoadingDemoPage, NotFoundPage, NotificationsFullPage, NumbersPage,
  PlatformPage, ProfilePage, RecordingsPage, SalesPage, ScriptsPage,
  SettingsPage, StatusPage, SupportPage, UsersPage,
} from "./pages/ModulePages";
import type { Locale, Role } from "./i18n/index";
import { canAccess } from "./config/navigation";

function HomePage({ role }: { role: Role }) {
  if (role === "supervisor") return <Navigate to="/live" replace />;
  if (role === "agent") return <Navigate to="/agent" replace />;
  if (role === "platform") return <Navigate to="/platform" replace />;
  return <DashboardPage />;
}

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const loc = useLocation();
  if (!canAccess(role, loc.pathname)) {
    return <Navigate to={role === "agent" ? "/agent" : role === "platform" ? "/platform" : role === "supervisor" ? "/live" : "/"} replace />;
  }
  return children;
}

export default function App() {
  const [role, setRole] = useState<Role>("admin");
  const [locale, setLocale] = useState<Locale>("en");

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/pending" element={<PendingApprovalPage />} />
      <Route path="/error" element={<ErrorPage />} />
      <Route path="/demo/loading" element={<LoadingDemoPage />} />
      <Route element={<AppShell role={role} locale={locale} onRole={setRole} onLocale={setLocale} />}>
        <Route index element={<Guard role={role}><HomePage role={role} /></Guard>} />
        <Route path="live" element={<Guard role={role}><LivePage /></Guard>} />
        <Route path="agent" element={<Guard role={role}><AgentPage /></Guard>} />
        <Route path="autodialer" element={<Guard role={role}><AutodialerPage /></Guard>} />
        <Route path="callbacks" element={<Guard role={role}><CallbacksPage /></Guard>} />
        <Route path="leads" element={<Guard role={role}><LeadsPage /></Guard>} />
        <Route path="leads/import" element={<Guard role={role}><LeadsImportPage /></Guard>} />
        <Route path="campaigns" element={<Guard role={role}><CampaignsPage /></Guard>} />
        <Route path="scripts" element={<Guard role={role}><ScriptsPage /></Guard>} />
        <Route path="sales" element={<Guard role={role}><SalesPage /></Guard>} />
        <Route path="reports" element={<Guard role={role}><ReportsPage /></Guard>} />
        <Route path="recordings" element={<Guard role={role}><RecordingsPage /></Guard>} />
        <Route path="users" element={<Guard role={role}><UsersPage /></Guard>} />
        <Route path="numbers" element={<Guard role={role}><NumbersPage /></Guard>} />
        <Route path="billing" element={<Guard role={role}><BillingPage /></Guard>} />
        <Route path="compliance" element={<Guard role={role}><CompliancePage /></Guard>} />
        <Route path="support" element={<Guard role={role}><SupportPage /></Guard>} />
        <Route path="settings" element={<Guard role={role}><SettingsPage /></Guard>} />
        <Route path="integrations" element={<Guard role={role}><IntegrationsPage /></Guard>} />
        <Route path="status" element={<Guard role={role}><StatusPage /></Guard>} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notifications" element={<NotificationsFullPage />} />
        <Route path="platform" element={<Guard role={role}><PlatformPage /></Guard>} />
        <Route path="platform/approvals" element={<Guard role={role}><PlatformPage /></Guard>} />
        <Route path="platform/clients" element={<Guard role={role}><PlatformPage /></Guard>} />
        <Route path="platform/users" element={<Guard role={role}><UsersPage /></Guard>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
