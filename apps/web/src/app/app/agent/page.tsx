import { getAppContext } from "@/auth/app-context";
import { AgentClient } from "./agent-client";

export default async function AgentPage() {
  const { locale, dict, role } = await getAppContext();
  return <AgentClient locale={locale} dict={dict} role={role} />;
}
