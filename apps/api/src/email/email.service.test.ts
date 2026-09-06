import { describe, expect, it } from "vitest";
import { EmailService } from "./email.service.js";

describe("EmailService", () => {
  it("reports not configured without integrations", () => {
    const svc = new EmailService();
    expect(svc.isConfigured()).toBe(false);
    expect(svc.resolveSmtp()).toBeNull();
  });

  it("resolves smtp from integrations store", () => {
    const integrations = {
      listAll: () => [
        {
          id: "email.smtp",
          definitionId: "email.smtp",
          organizationId: "",
          enabled: true,
          settings: {
            host: "smtp.example.com",
            port: "587",
            fromAddress: "noreply@example.com",
            tls: true,
            username: "user",
          },
        },
      ],
      getStore: () => ({
        revealSecret: (_id: string, key: string) => (key === "password" ? "secret" : undefined),
      }),
    } as unknown as import("../integrations/integrations.service.js").IntegrationsService;
    const svc = new EmailService(integrations);
    expect(svc.isConfigured()).toBe(true);
    expect(svc.resolveSmtp()?.host).toBe("smtp.example.com");
  });
});
