/** Shared Scripta types and helpers — single source for admin + agent. */

export type ScriptaSection = {
  id: string;
  title: string;
  content: string;
};

export type ScriptaAttachment = {
  id: string;
  name: string;
  mimeType: string;
  content: string;
};

export type ScriptaDoc = {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  versionNum: number;
  sections: ScriptaSection[];
  bodyText: string;
  notes: string;
  attachments: ScriptaAttachment[];
  published: boolean;
  updatedAt: string;
};

export const SCRIPTA_STORAGE_KEY = 'atlascall-scripta-v1';

export const SCRIPT_VARIABLES = [
  { key: 'firstName', label: 'First Name' },
  { key: 'lastName', label: 'Last Name' },
  { key: 'company', label: 'Company' },
  { key: 'agentName', label: 'Agent Name' },
  { key: 'productName', label: 'Product' },
] as const;

export function sectionsFromText(text: string, title = 'Script'): ScriptaSection[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed.split(/\n(?=#{1,3}\s)/);
  if (parts.length > 1) {
    return parts.map((block, i) => {
      const lines = block.trim().split('\n');
      const head = lines[0]?.replace(/^#{1,3}\s*/, '') ?? `Section ${i + 1}`;
      return { id: `sec_${i}`, title: head, content: lines.slice(1).join('\n').trim() || head };
    });
  }
  return [{ id: 'main', title, content: trimmed }];
}

export function interpolateScript(text: string, ctx: Record<string, string>): string {
  const map: Record<string, string> = {
    first_name: ctx.firstName ?? '',
    firstName: ctx.firstName ?? '',
    last_name: ctx.lastName ?? '',
    lastName: ctx.lastName ?? '',
    company: ctx.company ?? 'your company',
    agent_name: ctx.agentName ?? 'Agent',
    agentName: ctx.agentName ?? 'Agent',
    product_name: ctx.productName ?? 'ChezRelais AK',
    productName: ctx.productName ?? 'ChezRelais AK',
    ...ctx,
  };
  return text.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => map[key] ?? `{{${key}}}`);
}

export function readScriptaStore(): ScriptaDoc[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SCRIPTA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScriptaDoc[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeScriptaStore(docs: ScriptaDoc[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SCRIPTA_STORAGE_KEY, JSON.stringify(docs));
  window.dispatchEvent(new CustomEvent('scripta-updated'));
}

export function getActiveScripta(docs: ScriptaDoc[]): ScriptaDoc | null {
  return docs.find((d) => d.published) ?? docs[0] ?? null;
}

export async function readFileAsAttachment(file: File): Promise<ScriptaAttachment> {
  const textTypes = ['text/plain', 'text/markdown', 'application/json'];
  const isText = textTypes.includes(file.type) || /\.(txt|md|csv)$/i.test(file.name);
  let content = '';
  if (isText) {
    content = await file.text();
  } else {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
    content = btoa(binary);
  }
  return {
    id: `att_${Date.now()}`,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    content,
  };
}

export const DEFAULT_SCRIPTA: ScriptaDoc = {
  id: 'scripta_default',
  name: 'FR B2B Sales Script',
  description: 'Default outbound sales script',
  category: 'Sales',
  version: '2.0',
  versionNum: 2,
  sections: [
    {
      id: 'opening',
      title: 'Opening',
      content:
        "Bonjour {{firstName}}, je m'appelle {{agentName}} de ChezRelais AK. J'ai remarqué que {{company}} — avez-vous un moment ?",
    },
    {
      id: 'discovery',
      title: 'Discovery',
      content:
        "1. Quel système téléphonique utilisez-vous ?\n2. Combien d'employés font des appels commerciaux ?\n3. Quels sont vos principaux défis ?",
    },
    {
      id: 'closing',
      title: 'Closing',
      content: 'Proposer une démo de 15 minutes. Confirmer email et créneau.',
    },
    {
      id: 'objection-price',
      title: 'Objection — Price',
      content:
        '« Nous sommes déjà équipés » → Montrer le ROI : réduction des coûts opérateur et conformité intégrée.',
    },
    {
      id: 'objection-time',
      title: 'Objection — No time',
      content: '« Pas le temps » → Proposer 10 minutes demain ou un créneau fixe la semaine prochaine.',
    },
    {
      id: 'objection-email',
      title: 'Objection — Send email',
      content: '« Envoyez un email » → Offrir un résumé après un appel de 5 minutes pour personnaliser.',
    },
  ],
  bodyText: '',
  notes: 'Rappeler: mentionner conformité RGPD et support 24/7.',
  attachments: [],
  published: true,
  updatedAt: new Date().toISOString(),
};
