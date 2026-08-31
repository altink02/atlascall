import { INTEGRATION_CATALOG } from "@atlascall/integrations";

/** Static docs URLs from catalog — not sourced from runtime API state. */
export const INTEGRATION_DOCS_URLS: Readonly<Record<string, string>> = Object.fromEntries(
  INTEGRATION_CATALOG.filter((d) => d.docsUrl).map((d) => [d.id, d.docsUrl!]),
);
