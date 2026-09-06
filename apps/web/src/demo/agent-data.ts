/** Realistic mock data for agent desktop — mirrors the API response shape. */

export const AGENT_STATS = {
  callsToday: 14,
  talkTimeMinutes: 47,
  conversions: 3,
  callbacksDue: 2,
  leadsAssigned: 5,
};

export type CurrentLead = {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
  phone: string;
  email: string | null;
  status: string;
  priority: string;
  consentStatus: string;
  tags: string[];
  lastContactAt: string | null;
  attemptCount: number;
  companyAddress?: string;
  jobTitle?: string;
};

export const EMPTY_LEAD: CurrentLead = {
  id: "",
  firstName: "",
  lastName: "",
  company: null,
  phone: "",
  email: null,
  status: "",
  priority: "",
  consentStatus: "",
  tags: [],
  lastContactAt: null,
  attemptCount: 0,
};

export const EMPTY_AGENT_STATS = {
  callsToday: 0,
  talkTimeMinutes: 0,
  conversions: 0,
  callbacksDue: 0,
  leadsAssigned: 0,
};

export const CURRENT_LEAD: CurrentLead = {
  id: "lead_1",
  firstName: "Camille",
  lastName: "Dupont",
  company: "Nord Soft",
  phone: "+33611000001",
  email: "camille@nordsoft.fr",
  status: "interested",
  priority: "high",
  consentStatus: "granted",
  tags: ["B2B", "SaaS", "Paris"],
  lastContactAt: "2026-08-26T14:30:00Z",
  attemptCount: 2,
  companyAddress: "15 Rue de la Paix, 75001 Paris",
  jobTitle: "Directrice Commerciale",
};

export type ScriptSection = {
  id: string;
  title: string;
  content: string;
};

export type CampaignScript = {
  id: string;
  name: string;
  version: string;
  sections: ScriptSection[];
};

export const CAMPAIGN_SCRIPT: CampaignScript = {
  id: "script_1",
  name: "FR B2B Sales Script",
  version: "2.1",
  sections: [
    {
      id: "opening",
      title: "Opening",
      content:
        "Bonjour {{first_name}}, je m'appelle {{agent_name}} de ChezRelais AK. J'ai remarqué que {{company}} est basé à Paris — avez-vous un moment pour discuter de vos besoins en solutions de communication ?",
    },
    {
      id: "discovery",
      title: "Discovery",
      content:
        "1. Quel système téléphonique utilisez-vous actuellement ?\n2. Combien d'employés font des appels commerciaux ?\n3. Quels sont vos principaux défis avec votre setup actuel ?",
    },
    {
      id: "presentation",
      title: "Presentation",
      content:
        "Notre solution propose :\n✓ Appels illimités depuis votre navigateur\n✓ Intégration CRM native\n✓ Analytics en temps réel\n✓ Conforme RGPD et ARCEP",
    },
    {
      id: "objections",
      title: "Objection Handlers",
      content:
        "Prix : \"Je comprends. Comparé à votre solution actuelle qui vous coûte X€/mois, nous offrons...\"\n\nTiming : \"Absolument, quand serait-il pertinent de se retrouver pour une démo ?\"\n\nConcurrence : \"Ce qui nous distingue, c'est...\"",
    },
    {
      id: "closing",
      title: "Closing",
      content:
        "Basé sur notre conversation, je recommande le plan Scale à 499€/mois avec 20 utilisateurs. Quand souhaitez-vous commencer votre période d'essai gratuite de 14 jours ?",
    },
    {
      id: "compliance",
      title: "Compliance Statement",
      content:
        "Ce appel est enregistré pour des fins de qualité et formation. Conformément au RGPD, vous pouvez exercer votre droit d'accès, de rectification et d'effacement en contactant privacy@chezrelaisak.online. Vous pouvez vous opposer à ce traitement à tout moment.",
    },
  ],
};

export type CallRecord = {
  id: string;
  date: string;
  durationSec: number;
  disposition: string;
  agentName: string;
  notes: string;
  recordingAvailable: boolean;
};

export const CALL_HISTORY: CallRecord[] = [
  {
    id: "call_1",
    date: "2026-08-26T14:30:00Z",
    durationSec: 142,
    disposition: "callback",
    agentName: "A. Demo",
    notes:
      "Très intéressé, veut une démo. Rappel planifié pour vendredi 29/08 à 10h. Budget confirmé ~500€/mois.",
    recordingAvailable: true,
  },
  {
    id: "call_2",
    date: "2026-08-25T10:15:00Z",
    durationSec: 89,
    disposition: "no_answer",
    agentName: "B. Demo",
    notes: "Pas répondu. Laisser un message vocal.",
    recordingAvailable: false,
  },
  {
    id: "call_3",
    date: "2026-08-24T09:00:00Z",
    durationSec: 203,
    disposition: "interested",
    agentName: "A. Demo",
    notes:
      "Premier contact. Montre de l'intérêt pour le plan Scale. Demande une proposition écrite.",
    recordingAvailable: true,
  },
];

export type NextLead = {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
};

export const NEXT_LEAD: NextLead = {
  id: "lead_2",
  firstName: "Jonas",
  lastName: "Berg",
  company: "Alpine Retail",
  phone: "+33611000002",
};

export type DispositionOption = {
  value: string;
  label: string;
  color: string;
};

export const DISPOSITION_OPTIONS: DispositionOption[] = [
  { value: "interested", label: "Interested", color: "green" },
  { value: "not_interested", label: "Not Interested", color: "gray" },
  { value: "callback", label: "Schedule Callback", color: "blue" },
  { value: "voicemail", label: "Voicemail", color: "yellow" },
  { value: "wrong_number", label: "Wrong Number", color: "red" },
  { value: "no_answer", label: "No Answer", color: "orange" },
  { value: "busy", label: "Busy", color: "orange" },
  { value: "do_not_call", label: "Do Not Call", color: "red" },
];

export type AgentCampaign = {
  id: string;
  name: string;
  dialMode: string;
  scriptId: string | null;
};

export const CURRENT_CAMPAIGN: AgentCampaign = {
  id: "camp_1",
  name: "FR B2B Sales — Paris Region",
  dialMode: "preview",
  scriptId: "script_1",
};
