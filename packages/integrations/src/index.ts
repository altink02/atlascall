/**
 * Pluggable supplier registry.
 * Admins paste API keys later — adapters stay dormant until configured.
 */

export type IntegrationCategory =
  | "numbers"
  | "sip"
  | "billing"
  | "crm"
  | "email"
  | "ai";

export type IntegrationStatus =
  | "ready_mock"
  | "not_configured"
  | "configured"
  | "error"
  | "disabled";

export type FieldType = "text" | "password" | "url" | "select" | "boolean";

export type IntegrationField = {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  /** Never echo back to UI after save */
  secret?: boolean;
};

export type IntegrationDefinition = {
  id: string;
  category: IntegrationCategory;
  name: string;
  description: string;
  docsUrl?: string;
  /** Adapter implemented (mock or real). false = UI ready, code stub later */
  adapterImplemented: boolean;
  fields: IntegrationField[];
};

export type IntegrationConfigPublic = {
  id: string;
  definitionId: string;
  category: IntegrationCategory;
  enabled: boolean;
  status: IntegrationStatus;
  /** Tenant org; empty string = platform-global */
  organizationId: string;
  /** Non-secret settings only */
  settings: Record<string, string | boolean>;
  /** Secret keys present (values never returned) */
  secretsConfigured: string[];
  lastTestAt?: string | undefined;
  lastTestOk?: boolean | undefined;
  lastTestDetail?: string | undefined;
  updatedAt: string;
};

export type UpsertIntegrationInput = {
  definitionId: string;
  enabled: boolean;
  settings: Record<string, string | boolean>;
  /** Only include secrets being set/changed; omit to keep existing */
  secrets?: Record<string, string>;
  /** Tenant org; empty/omit = platform-global legacy row */
  organizationId?: string;
};

export type IntegrationTestResult = {
  ok: boolean;
  status: IntegrationStatus;
  detail: string;
  testedAt: string;
};

export const INTEGRATION_CATALOG: readonly IntegrationDefinition[] = [
  {
    id: "numbers.mock",
    category: "numbers",
    name: "Mock numbers (demo)",
    description:
      "Fictional FR catalog for local demos and CI. Optional — off by default in production.",
    adapterImplemented: true,
    fields: [],
  },
  {
    id: "numbers.telnyx",
    category: "numbers",
    name: "Telnyx",
    description:
      "DID géographiques / portabilité. Recherche + commande via Available Phone Numbers / Number Orders.",
    docsUrl: "https://developers.telnyx.com/",
    adapterImplemented: true,
    fields: [
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
        required: true,
        secret: true,
        placeholder: "KEY...",
      },
      {
        key: "publicKey",
        label: "Public Key (webhooks)",
        type: "password",
        required: false,
        secret: true,
      },
      {
        key: "connectionId",
        label: "Connection ID",
        type: "text",
        required: false,
        help: "SIP connection used for outbound CLI",
      },
      {
        key: "defaultCountry",
        label: "Default country",
        type: "select",
        required: true,
        options: [
          { value: "FR", label: "France" },
          { value: "BE", label: "Belgium" },
          { value: "DE", label: "Germany" },
        ],
      },
    ],
  },
  {
    id: "numbers.ovh",
    category: "numbers",
    name: "OVH Telecom",
    description:
      "Numéros FR via API OVH (zones + specificNumbers + order/claim). Nécessite AK/AS/CK + billingAccount.",
    docsUrl: "https://api.ovh.com/",
    adapterImplemented: true,
    fields: [
      {
        key: "appKey",
        label: "Application Key",
        type: "password",
        required: true,
        secret: true,
      },
      {
        key: "appSecret",
        label: "Application Secret",
        type: "password",
        required: true,
        secret: true,
      },
      {
        key: "consumerKey",
        label: "Consumer Key",
        type: "password",
        required: true,
        secret: true,
      },
      {
        key: "endpoint",
        label: "API endpoint",
        type: "select",
        required: true,
        options: [
          { value: "ovh-eu", label: "OVH Europe" },
          { value: "ovh-ca", label: "OVH Canada" },
        ],
      },
      {
        key: "billingAccount",
        label: "Telephony billing account",
        type: "text",
        required: true,
        help: "OVH telephony billingAccount used to claim/order numbers",
      },
      {
        key: "contactCity",
        label: "Order contact city",
        type: "text",
        required: false,
        placeholder: "Paris",
      },
      {
        key: "contactZip",
        label: "Order contact ZIP",
        type: "text",
        required: false,
        placeholder: "75001",
      },
      {
        key: "contactEmail",
        label: "Order contact email",
        type: "text",
        required: false,
      },
      {
        key: "legalform",
        label: "Legal form",
        type: "select",
        required: false,
        options: [
          { value: "individual", label: "Individual" },
          { value: "corporation", label: "Corporation" },
        ],
      },
    ],
  },
  {
    id: "numbers.twilio",
    category: "numbers",
    name: "Twilio",
    description: "Numbers + Voice. Recherche + achat via Available / Incoming Phone Numbers API.",
    docsUrl: "https://www.twilio.com/docs",
    adapterImplemented: true,
    fields: [
      {
        key: "accountSid",
        label: "Account SID",
        type: "text",
        required: true,
      },
      {
        key: "authToken",
        label: "Auth Token",
        type: "password",
        required: true,
        secret: true,
      },
      {
        key: "apiKeySid",
        label: "API Key SID",
        type: "text",
        required: false,
      },
      {
        key: "apiKeySecret",
        label: "API Key Secret",
        type: "password",
        required: false,
        secret: true,
      },
    ],
  },
  {
    id: "numbers.wholesale",
    category: "numbers",
    name: "Wholesale / custom SIP DID",
    description:
      "Manual / wholesale DIDs. Attach numbers you already own via Numbers → Attach (no carrier purchase API).",
    adapterImplemented: true,
    fields: [
      {
        key: "apiBaseUrl",
        label: "API base URL",
        type: "url",
        required: false,
        placeholder: "https://api.partner.example/v1",
      },
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
        required: false,
        secret: true,
      },
      {
        key: "authHeader",
        label: "Auth header name",
        type: "text",
        required: false,
        placeholder: "Authorization",
      },
      {
        key: "notes",
        label: "Ops notes",
        type: "text",
        required: false,
        help: "Visible to technicians only",
      },
    ],
  },
  {
    id: "sip.commpeak",
    category: "sip",
    name: "CommPeak SIP",
    description:
      "Outbound SIP trunk via CommPeak. Save username/password here — they persist in the database and are used for REGISTER and outbound calls. Env SIP_* is only a bootstrap fallback.",
    docsUrl: "https://docs.commpeak.com/docs/integrating-webrtc-applications-with-commpeak",
    adapterImplemented: true,
    fields: [
      {
        key: "domain",
        label: "SIP domain",
        type: "text",
        required: true,
        placeholder: "sip.commpeak.com",
        help: "Usually sip.commpeak.com. Saved with this trunk.",
      },
      {
        key: "port",
        label: "SIP port",
        type: "text",
        required: true,
        placeholder: "5060",
      },
      {
        key: "transport",
        label: "Transport",
        type: "select",
        required: true,
        options: [
          { value: "tcp", label: "TCP (recommended on Render)" },
          { value: "udp", label: "UDP" },
          { value: "tls", label: "TLS" },
          { value: "wss", label: "WSS (softphone)" },
        ],
      },
      {
        key: "username",
        label: "SIP username",
        type: "text",
        required: true,
      },
      {
        key: "password",
        label: "SIP password",
        type: "password",
        required: true,
        secret: true,
        help: "Stored sealed on the API. Leave blank on later saves to keep the existing password.",
      },
      {
        key: "wsUrl",
        label: "WebSocket URL (softphone)",
        type: "url",
        required: false,
        placeholder: "wss://sip.commpeak.com:7443",
      },
    ],
  },
  {
    id: "sip.asterisk",
    category: "sip",
    name: "Asterisk ARI",
    description: "Moteur média par défaut. Renseignez ARI quand le serveur est prêt.",
    docsUrl: "https://docs.asterisk.org/Configuration/Interfaces/Asterisk-REST-Interface-ARI/",
    adapterImplemented: false,
    fields: [
      {
        key: "ariUrl",
        label: "ARI URL",
        type: "url",
        required: true,
        placeholder: "http://127.0.0.1:8088/ari",
      },
      {
        key: "ariUser",
        label: "ARI username",
        type: "text",
        required: true,
      },
      {
        key: "ariPassword",
        label: "ARI password",
        type: "password",
        required: true,
        secret: true,
      },
      {
        key: "appName",
        label: "Stasis app name",
        type: "text",
        required: true,
        placeholder: "atlascall",
      },
    ],
  },
  {
    id: "sip.carrier",
    category: "sip",
    name: "SIP trunk (carrier)",
    description: "Trunk SIP vers l’opérateur. Secrets chiffrés — jamais exposés en clair après sauvegarde.",
    adapterImplemented: true,
    fields: [
      {
        key: "host",
        label: "SIP host",
        type: "text",
        required: true,
        placeholder: "sip.provider.example",
      },
      {
        key: "port",
        label: "Port",
        type: "text",
        required: true,
        placeholder: "5061",
      },
      {
        key: "transport",
        label: "Transport",
        type: "select",
        required: true,
        options: [
          { value: "tls", label: "TLS" },
          { value: "tcp", label: "TCP" },
          { value: "udp", label: "UDP" },
          { value: "ws", label: "WS" },
          { value: "wss", label: "WSS" },
        ],
      },
      {
        key: "username",
        label: "Username",
        type: "text",
        required: true,
      },
      {
        key: "password",
        label: "Password",
        type: "password",
        required: true,
        secret: true,
      },
      {
        key: "fromDomain",
        label: "From domain",
        type: "text",
        required: false,
      },
    ],
  },
  {
    id: "billing.stripe",
    category: "billing",
    name: "Stripe Billing",
    description:
      "Abonnements SaaS. Laissez vide en self-host. Checkout réel uniquement avec sk_…",
    docsUrl: "https://stripe.com/docs/billing",
    adapterImplemented: false,
    fields: [
      {
        key: "secretKey",
        label: "Secret key",
        type: "password",
        required: true,
        secret: true,
        placeholder: "sk_test_…",
      },
      {
        key: "webhookSecret",
        label: "Webhook secret",
        type: "password",
        required: true,
        secret: true,
        placeholder: "whsec_…",
      },
      {
        key: "priceStarter",
        label: "Price ID Starter",
        type: "text",
        required: false,
        placeholder: "price_…",
      },
      {
        key: "priceGrowth",
        label: "Price ID Growth",
        type: "text",
        required: false,
      },
      {
        key: "priceScale",
        label: "Price ID Scale",
        type: "text",
        required: false,
      },
      {
        key: "publishableKey",
        label: "Publishable key",
        type: "text",
        required: false,
        placeholder: "pk_test_…",
      },
    ],
  },
  {
    id: "crm.espo",
    category: "crm",
    name: "EspoCRM",
    description: "Sync optionnel via REST. AGPL — process isolé, pas embarqué.",
    docsUrl: "https://docs.espocrm.com/",
    adapterImplemented: false,
    fields: [
      {
        key: "baseUrl",
        label: "Base URL",
        type: "url",
        required: true,
      },
      {
        key: "apiKey",
        label: "API Key",
        type: "password",
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: "email.smtp",
    category: "email",
    name: "SMTP",
    description:
      "Transactional email (password reset, user invites, billing alerts). Configure host/from; AtlasCall sends via nodemailer.",
    adapterImplemented: true,
    fields: [
      { key: "host", label: "Host", type: "text", required: true },
      { key: "port", label: "Port", type: "text", required: true, placeholder: "587" },
      { key: "username", label: "Username", type: "text", required: false },
      {
        key: "password",
        label: "Password",
        type: "password",
        required: false,
        secret: true,
      },
      {
        key: "fromAddress",
        label: "From address",
        type: "text",
        required: true,
        placeholder: "noreply@example.com",
      },
      {
        key: "tls",
        label: "TLS",
        type: "boolean",
        required: true,
      },
    ],
  },
] as const;

export function getDefinition(id: string): IntegrationDefinition {
  const def = INTEGRATION_CATALOG.find((d) => d.id === id);
  if (!def) throw new Error(`Unknown integration: ${id}`);
  return def;
}

export function secretFieldKeys(def: IntegrationDefinition): string[] {
  return def.fields.filter((f) => f.secret).map((f) => f.key);
}

export function splitSettingsAndSecrets(
  def: IntegrationDefinition,
  input: Record<string, string | boolean>,
): {
  settings: Record<string, string | boolean>;
  secrets: Record<string, string>;
} {
  const secretKeys = new Set(secretFieldKeys(def));
  const settings: Record<string, string | boolean> = {};
  const secrets: Record<string, string> = {};
  for (const [k, v] of Object.entries(input)) {
    if (secretKeys.has(k)) {
      if (typeof v === "string" && v.length > 0) secrets[k] = v;
    } else {
      settings[k] = v;
    }
  }
  return { settings, secrets };
}

/**
 * Derive public status from stored config (no live network).
 */
export function deriveStatus(input: {
  definition: IntegrationDefinition;
  enabled: boolean;
  secretsConfigured: string[];
  settings: Record<string, string | boolean>;
  lastTestOk?: boolean;
}): IntegrationStatus {
  if (!input.enabled) return "disabled";
  if (input.definition.id.endsWith(".mock")) return "ready_mock";

  const required = input.definition.fields.filter((f) => f.required);
  for (const field of required) {
    if (field.secret) {
      if (!input.secretsConfigured.includes(field.key)) return "not_configured";
    } else if (
      input.settings[field.key] === undefined ||
      input.settings[field.key] === ""
    ) {
      return "not_configured";
    }
  }

  if (input.lastTestOk === false) return "error";
  if (!input.definition.adapterImplemented) {
    // Credentials may be stored; live calls deferred until adapter ships
    return "configured";
  }
  return "configured";
}

/**
 * Test hook — real HTTP later. Mock always passes; others validate presence only.
 */
export function testIntegration(input: {
  definition: IntegrationDefinition;
  enabled: boolean;
  secretsConfigured: string[];
  settings: Record<string, string | boolean>;
}): IntegrationTestResult {
  const testedAt = new Date().toISOString();
  if (!input.enabled) {
    return {
      ok: false,
      status: "disabled",
      detail: "Integration disabled",
      testedAt,
    };
  }
  if (input.definition.id === "numbers.mock") {
    return {
      ok: true,
      status: "ready_mock",
      detail: "Mock number inventory OK",
      testedAt,
    };
  }

  const status = deriveStatus({ ...input });
  if (status === "not_configured") {
    return {
      ok: false,
      status,
      detail: "Missing required credentials or settings — paste API keys in admin",
      testedAt,
    };
  }

  if (!input.definition.adapterImplemented) {
    return {
      ok: true,
      status: "configured",
      detail:
        "Credentials stored. Live API adapter not enabled yet — ready for plug-in when you add the supplier account.",
      testedAt,
    };
  }

  return {
    ok: true,
    status: "configured",
    detail: "Configuration looks complete (connectivity probe deferred)",
    testedAt,
  };
}
