import { PrismaClient } from "@prisma/client";
import { formatScriptVersionLabel } from "./script-version-label.js";

export { formatScriptVersionLabel } from "./script-version-label.js";

const prisma = new PrismaClient();

export async function resolveScriptVersionLabel(
  scriptId: string | null | undefined,
): Promise<string | null> {
  if (!scriptId) return null;
  const script = await prisma.script.findUnique({
    where: { id: scriptId },
    select: { id: true, name: true, version: true, versionNum: true },
  });
  if (!script) return scriptId;
  return formatScriptVersionLabel(script);
}

export async function resolveCampaignScriptVersion(
  campaignId: string | null | undefined,
): Promise<string | null> {
  if (!campaignId) return null;
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { scriptId: true },
  });
  return resolveScriptVersionLabel(campaign?.scriptId);
}
