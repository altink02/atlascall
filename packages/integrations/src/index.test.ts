import { describe, expect, it } from "vitest";
import {
  INTEGRATION_CATALOG,
  deriveStatus,
  getDefinition,
  splitSettingsAndSecrets,
  testIntegration,
} from "./index.js";

describe("@atlascall/integrations", () => {
  it("lists number suppliers ready for future API keys", () => {
    const numbers = INTEGRATION_CATALOG.filter((d) => d.category === "numbers");
    expect(numbers.map((n) => n.id)).toEqual(
      expect.arrayContaining([
        "numbers.mock",
        "numbers.telnyx",
        "numbers.ovh",
        "numbers.twilio",
        "numbers.wholesale",
      ]),
    );
  });

  it("keeps secrets out of settings split", () => {
    const def = getDefinition("numbers.telnyx");
    const { settings, secrets } = splitSettingsAndSecrets(def, {
      apiKey: "KEY_SECRET",
      defaultCountry: "FR",
      connectionId: "conn_1",
    });
    expect(secrets.apiKey).toBe("KEY_SECRET");
    expect(settings.defaultCountry).toBe("FR");
    expect(settings).not.toHaveProperty("apiKey");
  });

  it("marks Telnyx not_configured until secrets present", () => {
    const def = getDefinition("numbers.telnyx");
    expect(
      deriveStatus({
        definition: def,
        enabled: true,
        secretsConfigured: [],
        settings: { defaultCountry: "FR" },
      }),
    ).toBe("not_configured");
  });

  it("tests mock successfully without credentials", () => {
    const def = getDefinition("numbers.mock");
    const result = testIntegration({
      definition: def,
      enabled: true,
      secretsConfigured: [],
      settings: {},
    });
    expect(result.ok).toBe(true);
    expect(result.status).toBe("ready_mock");
  });
});
