/** Immutable label stored on Call.scriptVersion for audit / QA. */
export function formatScriptVersionLabel(script: {
  id: string;
  name: string;
  version: string;
  versionNum: number;
}): string {
  const ver = script.version?.trim() || String(script.versionNum || 1);
  return `${script.name} @ ${ver} (${script.id})`;
}
