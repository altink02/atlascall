import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  Inject,
  Optional,
  forwardRef,
} from "@nestjs/common";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { IntegrationsService } from "../integrations/integrations.service.js";

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type SmtpResolved = {
  storeId: string;
  host: string;
  port: number;
  username?: string;
  password?: string;
  fromAddress: string;
  tls: boolean;
};

@Injectable()
export class EmailService {
  constructor(
    @Optional()
    @Inject(forwardRef(() => IntegrationsService))
    private readonly integrations?: IntegrationsService,
  ) {}

  /** Resolve enabled platform email.smtp with secrets. */
  resolveSmtp(): SmtpResolved | null {
    if (!this.integrations) return null;
    const store = this.integrations.getStore();
    const candidates = this.integrations
      .listAll()
      .filter((c) => c.definitionId === "email.smtp" && c.enabled);
    const ordered = [
      ...candidates.filter((c) => !c.organizationId),
      ...candidates,
    ];
    for (const cfg of ordered) {
      const host = String(cfg.settings.host ?? "").trim();
      const fromAddress = String(cfg.settings.fromAddress ?? "").trim();
      const port = Number(cfg.settings.port ?? 587);
      if (!host || !fromAddress || !Number.isFinite(port) || port <= 0) continue;
      const username = String(cfg.settings.username ?? "").trim() || undefined;
      const password = store.revealSecret(cfg.id, "password") || undefined;
      const tls = cfg.settings.tls !== false;
      return {
        storeId: cfg.id,
        host,
        port,
        ...(username ? { username } : {}),
        ...(password ? { password } : {}),
        fromAddress,
        tls,
      };
    }
    return null;
  }

  isConfigured(): boolean {
    return this.resolveSmtp() !== null;
  }

  private createTransport(cfg: SmtpResolved): Transporter {
    return nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      requireTLS: cfg.tls && cfg.port !== 465,
      ...(cfg.username
        ? { auth: { user: cfg.username, pass: cfg.password ?? "" } }
        : {}),
    });
  }

  async send(input: SendEmailInput): Promise<{ messageId: string }> {
    const cfg = this.resolveSmtp();
    if (!cfg) {
      throw new ServiceUnavailableException({
        code: "EMAIL_NOT_CONFIGURED",
        message:
          "SMTP is not configured. Enable email.smtp under Integrations and save host/fromAddress.",
      });
    }
    if (!input.to?.trim() || !input.subject?.trim() || !input.text?.trim()) {
      throw new BadRequestException({
        code: "INVALID_EMAIL",
        message: "to, subject, and text are required",
      });
    }

    try {
      const transport = this.createTransport(cfg);
      const info = await transport.sendMail({
        from: cfg.fromAddress,
        to: input.to.trim(),
        subject: input.subject.trim(),
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      });
      return { messageId: String(info.messageId ?? "sent") };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new ServiceUnavailableException({
        code: "SMTP_SEND_FAILED",
        message: msg.slice(0, 400),
      });
    }
  }

  /** Connectivity probe for Integrations test button. */
  async probe(): Promise<{ ok: boolean; detail: string }> {
    const cfg = this.resolveSmtp();
    if (!cfg) {
      return { ok: false, detail: "email.smtp not enabled or incomplete" };
    }
    try {
      const transport = this.createTransport(cfg);
      await transport.verify();
      return { ok: true, detail: `SMTP reachable at ${cfg.host}:${cfg.port}` };
    } catch (e) {
      return {
        ok: false,
        detail: e instanceof Error ? e.message.slice(0, 200) : "SMTP verify failed",
      };
    }
  }
}
