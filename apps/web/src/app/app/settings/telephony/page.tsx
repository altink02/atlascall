import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";

export default async function SettingsTelephonyPage() {
  const { basePath } = await getAppContext();
  redirect(`${basePath}/integrations/telephony`);
}
