import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { WalletTxnType } from "@prisma/client";
import { can } from "@atlascall/rbac";
import { WebhooksService } from "../webhooks/webhooks.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { EmailService } from "../email/email.service.js";
import { prisma } from "../common/prisma.js";

/** Approximate start of calendar day in timezone (local midnight → UTC Date). */
function startOfZonedDay(now: Date, timeZone: string): Date {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  // Treat as UTC noon of previous day then adjust — use Date.parse of ISO local label as UTC midnight approximation
  return new Date(`${y}-${m}-${d}T00:00:00`);
}

function startOfZonedMonth(now: Date, timeZone: string): Date {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  });
  const parts = fmt.formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return new Date(`${y}-${m}-01T00:00:00`);
}

export type WalletMutationInput = {
  organizationId: string;
  amountCents: number;
  type: WalletTxnType;
  description: string;
  createdById?: string | null;
  idempotencyKey: string;
  referenceType?: string;
  referenceId?: string;
  metadata?: Record<string, unknown>;
  /** Stripe webhooks must credit after payment even if the tenant is suspended. */
  skipOperableCheck?: boolean;
};

@Injectable()
export class WalletService {
  constructor(
    @Optional() @Inject(WebhooksService) private readonly webhooks?: WebhooksService,
    @Optional() @Inject(NotificationsService) private readonly notifications?: NotificationsService,
    @Optional() @Inject(EmailService) private readonly email?: EmailService,
  ) {}

  private assertPlatformBilling(role: string) {
    if (!can(role as any, "platform.billing.manage") && role !== "PLATFORM_SUPER_ADMIN") {
      throw new ForbiddenException({
        code: "FORBIDDEN",
        message: "You do not have permission to manage wallets.",
      });
    }
  }

  async ensureWallet(organizationId: string, currency = "EUR") {
    const existing = await prisma.wallet.findUnique({ where: { organizationId } });
    if (existing) return existing;
    return prisma.wallet.create({
      data: { organizationId, currency, balanceCents: 0, reservedCents: 0 },
    });
  }

  async getWallet(organizationId: string) {
    const wallet = await this.ensureWallet(organizationId);
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        currency: true,
        minBalanceCents: true,
        lowBalanceThresholdCents: true,
        creditLimitCents: true,
        billingMode: true,
        status: true,
        manualSuspend: true,
      },
    });
    return {
      ...wallet,
      organization: org,
      availableCents: wallet.balanceCents - wallet.reservedCents,
      lowBalance: wallet.balanceCents <= (org?.lowBalanceThresholdCents ?? 0),
    };
  }

  async listTransactions(organizationId: string, limit = 50) {
    const wallet = await this.ensureWallet(organizationId);
    return prisma.walletTransaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: "desc" },
      take: Math.min(200, Math.max(1, limit)),
    });
  }

  async exportTransactionsCsv(organizationId: string, limit = 2000) {
    const rows = await this.listTransactions(organizationId, Math.min(5000, limit));
    const header = [
      "id",
      "type",
      "amountCents",
      "balanceBeforeCents",
      "balanceAfterCents",
      "currency",
      "description",
      "referenceType",
      "referenceId",
      "createdAt",
    ];
    const esc = (v: string | number | null | undefined) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [header.join(",")];
    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.type,
          r.amountCents,
          r.balanceBeforeCents,
          r.balanceAfterCents,
          r.currency,
          r.description,
          r.referenceType,
          r.referenceId,
          r.createdAt.toISOString(),
        ]
          .map(esc)
          .join(","),
      );
    }
    return lines.join("\n");
  }

  /** Spent cents in period (absolute of CALL_CHARGE + MANUAL_DEBIT debits). */
  async spentInPeriod(organizationId: string, from: Date, to: Date): Promise<number> {
    const wallet = await this.ensureWallet(organizationId);
    const rows = await prisma.walletTransaction.findMany({
      where: {
        walletId: wallet.id,
        createdAt: { gte: from, lt: to },
        type: { in: ["CALL_CHARGE", "MANUAL_DEBIT"] },
        amountCents: { lt: 0 },
      },
      select: { amountCents: true },
    });
    return rows.reduce((sum, r) => sum + Math.abs(r.amountCents), 0);
  }

  async assertSpendLimits(organizationId: string, additionalCents: number) {
    const org = await prisma.organization.findUnique({ where: { id: organizationId } });
    if (!org) throw new NotFoundException({ code: "ORG_NOT_FOUND", message: "Organization not found" });

    const now = new Date();
    const tz = org.timezone || "Europe/Paris";
    const dayStart = startOfZonedDay(now, tz);
    const monthStart = startOfZonedMonth(now, tz);

    if (org.dailySpendLimitCents != null) {
      const spent = await this.spentInPeriod(organizationId, dayStart, now);
      if (spent + additionalCents > org.dailySpendLimitCents) {
        throw new BadRequestException({
          code: "DAILY_SPEND_LIMIT",
          message: `Daily spend limit reached (€${(org.dailySpendLimitCents / 100).toFixed(2)}). Spent today €${(spent / 100).toFixed(2)}.`,
        });
      }
    }
    if (org.monthlySpendLimitCents != null) {
      const spent = await this.spentInPeriod(organizationId, monthStart, now);
      if (spent + additionalCents > org.monthlySpendLimitCents) {
        throw new BadRequestException({
          code: "MONTHLY_SPEND_LIMIT",
          message: `Monthly spend limit reached (€${(org.monthlySpendLimitCents / 100).toFixed(2)}). Spent this month €${(spent / 100).toFixed(2)}.`,
        });
      }
    }
  }

  /**
   * Atomic credit/debit with append-only ledger. Positive amountCents credits.
   */
  async mutate(input: WalletMutationInput) {
    if (!Number.isInteger(input.amountCents) || input.amountCents === 0) {
      throw new BadRequestException({
        code: "INVALID_AMOUNT",
        message: "amountCents must be a non-zero integer (cents).",
      });
    }
    if (!input.description?.trim()) {
      throw new BadRequestException({
        code: "REASON_REQUIRED",
        message: "A reason/description is required for wallet mutations.",
      });
    }

    if (!input.skipOperableCheck) {
      const { assertOrganizationOperableMutation } = await import("../common/org-operable.js");
      await assertOrganizationOperableMutation(input.organizationId);
    }

    const existing = await prisma.walletTransaction.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) return existing;

    return prisma.$transaction(async (tx) => {
      const wallet =
        (await tx.wallet.findUnique({ where: { organizationId: input.organizationId } })) ??
        (await tx.wallet.create({
          data: {
            organizationId: input.organizationId,
            currency: "EUR",
            balanceCents: 0,
            reservedCents: 0,
          },
        }));

      if (wallet.status !== "active") {
        throw new BadRequestException({
          code: "WALLET_FROZEN",
          message: "Wallet is not active.",
        });
      }

      const org = await tx.organization.findUnique({
        where: { id: input.organizationId },
        select: { creditLimitCents: true },
      });

      const floor = -(org?.creditLimitCents ?? 0);
      // Atomic guarded increment: a read-then-write here loses concurrent
      // mutations (two charges both reading the same balance), so the floor is
      // enforced inside the UPDATE itself.
      const guard = await tx.wallet.updateMany({
        where: { id: wallet.id, balanceCents: { gte: floor - input.amountCents } },
        data: { balanceCents: { increment: input.amountCents } },
      });
      if (guard.count === 0) {
        throw new BadRequestException({
          code: "INSUFFICIENT_BALANCE",
          message: `Insufficient balance. Available ${wallet.balanceCents} cents; operation requires ending at or above ${floor} cents.`,
        });
      }
      const updatedWallet = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
      const after = updatedWallet.balanceCents;
      const before = after - input.amountCents;

      return tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: input.type,
          amountCents: input.amountCents,
          balanceBeforeCents: before,
          balanceAfterCents: after,
          currency: wallet.currency,
          referenceType: input.referenceType ?? null,
          referenceId: input.referenceId ?? null,
          description: input.description.trim(),
          metadata: (input.metadata ?? {}) as object,
          createdById: input.createdById ?? null,
          idempotencyKey: input.idempotencyKey,
        },
      });
    }).then(async (txn) => {
      const event = input.amountCents >= 0 ? "wallet.credited" : "wallet.debited";
      await this.webhooks
        ?.dispatch({
          organizationId: input.organizationId,
          event,
          payload: {
            transactionId: txn.id,
            type: txn.type,
            amountCents: txn.amountCents,
            balanceAfterCents: txn.balanceAfterCents,
            currency: txn.currency,
          },
          idempotencyKey: `wallet:${txn.id}:${event}`,
        })
        .catch(() => undefined);
      await this.maybeNotifyLowBalance(input.organizationId).catch(() => undefined);
      return txn;
    });
  }

  private async maybeNotifyLowBalance(organizationId: string) {
    const [org, wallet] = await Promise.all([
      prisma.organization.findUnique({ where: { id: organizationId } }),
      prisma.wallet.findUnique({ where: { organizationId } }),
    ]);
    if (!org || !wallet) return;
    if (wallet.balanceCents > org.lowBalanceThresholdCents) return;

    const admins = await prisma.user.findMany({
      where: { organizationId, role: "TENANT_ADMIN", active: true },
      select: { id: true },
    });
    for (const admin of admins) {
      if (this.notifications) {
        await this.notifications.create({
          userId: admin.id,
          organizationId,
          type: "billing_low_balance",
          title: "Low wallet balance",
          body: `Available balance is €${(wallet.balanceCents / 100).toFixed(2)} (threshold €${(org.lowBalanceThresholdCents / 100).toFixed(2)}). Top up to avoid blocked outbound calls.`,
          href: "/app/billing",
          metadata: { balanceCents: wallet.balanceCents },
        });
      } else {
        await prisma.notification.create({
          data: {
            userId: admin.id,
            organizationId,
            type: "billing_low_balance",
            title: "Low wallet balance",
            body: `Available balance is €${(wallet.balanceCents / 100).toFixed(2)} (threshold €${(org.lowBalanceThresholdCents / 100).toFixed(2)}). Top up to avoid blocked outbound calls.`,
            href: "/app/billing",
            metadata: { balanceCents: wallet.balanceCents },
          },
        });
      }
    }

    if (this.email?.isConfigured()) {
      const adminUsers = await prisma.user.findMany({
        where: { organizationId, role: "TENANT_ADMIN", active: true },
        select: { email: true },
      });
      const body = `Available balance is €${(wallet.balanceCents / 100).toFixed(2)} (threshold €${(org.lowBalanceThresholdCents / 100).toFixed(2)}). Top up in AtlasCall Billing to avoid blocked outbound calls.`;
      for (const admin of adminUsers) {
        await this.email
          .send({
            to: admin.email,
            subject: "AtlasCall: low wallet balance",
            text: body,
          })
          .catch(() => undefined);
      }
    }

    const dayKey = new Date().toISOString().slice(0, 10);
    await this.webhooks
      ?.dispatch({
        organizationId,
        event: "low_balance",
        payload: {
          balanceCents: wallet.balanceCents,
          thresholdCents: org.lowBalanceThresholdCents,
          currency: wallet.currency,
        },
        idempotencyKey: `low_balance:${organizationId}:${dayKey}`,
      })
      .catch(() => undefined);
  }

  async topUp(
    role: string,
    actorId: string,
    organizationId: string,
    amountCents: number,
    reason: string,
    idempotencyKey: string,
  ) {
    this.assertPlatformBilling(role);
    if (amountCents <= 0) {
      throw new BadRequestException({ code: "INVALID_AMOUNT", message: "Top-up amount must be positive." });
    }
    const txn = await this.mutate({
      organizationId,
      amountCents,
      type: "TOPUP",
      description: reason,
      createdById: actorId,
      idempotencyKey,
    });
    await this.audit(actorId, organizationId, "WALLET_TOPUP", txn.id, {
      amountCents,
      reason,
    });
    return txn;
  }

  /**
   * Credit wallet after a paid Stripe Checkout session (idempotent by session id).
   * Does not require platform role — called only from verified webhooks.
   */
  async creditStripeTopup(input: {
    organizationId: string;
    amountCents: number;
    stripeSessionId: string;
    actorUserId?: string | null;
    currency?: string;
  }) {
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new BadRequestException({
        code: "INVALID_AMOUNT",
        message: "Stripe top-up amount must be a positive integer (cents).",
      });
    }
    if (!input.stripeSessionId?.trim()) {
      throw new BadRequestException({
        code: "INVALID_SESSION",
        message: "Stripe session id required for wallet top-up.",
      });
    }
    const currency = (input.currency ?? "eur").toLowerCase();
    if (currency !== "eur") {
      throw new BadRequestException({
        code: "UNSUPPORTED_CURRENCY",
        message: "Wallet top-ups are EUR only.",
      });
    }
    const sessionId = input.stripeSessionId.trim();
    const txn = await this.mutate({
      organizationId: input.organizationId,
      amountCents: input.amountCents,
      type: "TOPUP",
      description: `Stripe wallet top-up (€${(input.amountCents / 100).toFixed(2)})`,
      createdById: input.actorUserId ?? null,
      idempotencyKey: `stripe:wallet_topup:${sessionId}`,
      referenceType: "stripe_checkout_session",
      referenceId: sessionId,
      metadata: { source: "stripe", kind: "wallet_topup", sessionId },
      skipOperableCheck: true,
    });
    await this.audit(input.actorUserId ?? "stripe", input.organizationId, "WALLET_TOPUP_STRIPE", txn.id, {
      amountCents: input.amountCents,
      stripeSessionId: sessionId,
    });
    return txn;
  }

  async deduct(
    role: string,
    actorId: string,
    organizationId: string,
    amountCents: number,
    reason: string,
    idempotencyKey: string,
  ) {
    this.assertPlatformBilling(role);
    if (amountCents <= 0) {
      throw new BadRequestException({ code: "INVALID_AMOUNT", message: "Deduct amount must be positive." });
    }
    const txn = await this.mutate({
      organizationId,
      amountCents: -amountCents,
      type: "MANUAL_DEBIT",
      description: reason,
      createdById: actorId,
      idempotencyKey,
    });
    await this.audit(actorId, organizationId, "WALLET_DEBIT", txn.id, {
      amountCents: -amountCents,
      reason,
    });
    return txn;
  }

  async bonus(
    role: string,
    actorId: string,
    organizationId: string,
    amountCents: number,
    reason: string,
    idempotencyKey: string,
  ) {
    this.assertPlatformBilling(role);
    if (amountCents <= 0) {
      throw new BadRequestException({ code: "INVALID_AMOUNT", message: "Bonus amount must be positive." });
    }
    const txn = await this.mutate({
      organizationId,
      amountCents,
      type: "BONUS",
      description: reason,
      createdById: actorId,
      idempotencyKey,
    });
    await this.audit(actorId, organizationId, "WALLET_BONUS", txn.id, {
      amountCents,
      reason,
    });
    return txn;
  }

  async adjust(
    role: string,
    actorId: string,
    organizationId: string,
    amountCents: number,
    reason: string,
    idempotencyKey: string,
  ) {
    this.assertPlatformBilling(role);
    const txn = await this.mutate({
      organizationId,
      amountCents,
      type: "ADJUSTMENT",
      description: reason,
      createdById: actorId,
      idempotencyKey,
    });
    await this.audit(actorId, organizationId, "WALLET_ADJUSTMENT", txn.id, {
      amountCents,
      reason,
    });
    return txn;
  }

  /**
   * Reserve estimated minimum charge before outbound call.
   * Returns reservation txn id (or null when no wallet billing required).
   */
  async reserveForCall(input: {
    organizationId: string;
    callId: string;
    estimatedCents: number;
    actorId?: string;
  }): Promise<{ reservationTxnId: string | null; availableCents: number }> {
    const org = await prisma.organization.findUnique({ where: { id: input.organizationId } });
    if (!org) throw new NotFoundException({ code: "ORG_NOT_FOUND", message: "Organization not found" });

    const { assertOrgOperableMutation } = await import("../common/org-operable.js");
    assertOrgOperableMutation(org);

    const wallet = await this.ensureWallet(input.organizationId);
    const available = wallet.balanceCents - wallet.reservedCents;
    const need = Math.max(input.estimatedCents, org.minBalanceCents);

    if (wallet.status !== "active") {
      throw new BadRequestException({
        code: "WALLET_FROZEN",
        message: "Wallet is frozen; outbound calling is blocked.",
      });
    }

    // Pure subscription with included minutes and no pay-per-use: skip wallet reserve when balance unused
    if (org.billingMode === "subscription" && need <= 0) {
      return { reservationTxnId: null, availableCents: available };
    }

    if (available + org.creditLimitCents < need) {
      throw new BadRequestException({
        code: "INSUFFICIENT_BALANCE",
        message: `Insufficient balance. Estimated minimum call charge is €${(need / 100).toFixed(2)}; available balance is €${(available / 100).toFixed(2)}.`,
      });
    }

    await this.assertSpendLimits(input.organizationId, Math.max(need, 0));

    if (need <= 0) {
      return { reservationTxnId: null, availableCents: available };
    }

    const result = await prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
      const avail = w.balanceCents - w.reservedCents;
      if (avail + org.creditLimitCents < need) {
        throw new BadRequestException({
          code: "INSUFFICIENT_BALANCE",
          message: `Insufficient balance. Estimated minimum call charge is €${(need / 100).toFixed(2)}; available balance is €${(avail / 100).toFixed(2)}.`,
        });
      }
      // Increment first, then verify against the returned row: if a concurrent
      // reservation pushed the wallet past its limit, throwing rolls both back.
      const reserved = await tx.wallet.update({
        where: { id: w.id },
        data: { reservedCents: { increment: need } },
      });
      if (reserved.balanceCents - reserved.reservedCents + org.creditLimitCents < 0) {
        throw new BadRequestException({
          code: "INSUFFICIENT_BALANCE",
          message: `Insufficient balance. Estimated minimum call charge is €${(need / 100).toFixed(2)}; available balance is €${((reserved.balanceCents - w.reservedCents) / 100).toFixed(2)}.`,
        });
      }
      const txn = await tx.walletTransaction.create({
        data: {
          walletId: w.id,
          type: "RESERVATION",
          amountCents: -need,
          balanceBeforeCents: w.balanceCents,
          balanceAfterCents: w.balanceCents,
          currency: w.currency,
          referenceType: "Call",
          referenceId: input.callId,
          description: `Reserve €${(need / 100).toFixed(2)} for outbound call`,
          createdById: input.actorId ?? null,
          idempotencyKey: `reserve:${input.callId}`,
          metadata: { reservedCents: need },
        },
      });
      return txn;
    });

    return { reservationTxnId: result.id, availableCents: available - need };
  }

  async finalizeCallCharge(input: {
    organizationId: string;
    callId: string;
    chargeCents: number;
    reservationTxnId?: string | null;
    actorId?: string;
  }) {
    const wallet = await this.ensureWallet(input.organizationId);
    const idempotencyKey = `charge:${input.callId}`;

    const existing = await prisma.walletTransaction.findUnique({ where: { idempotencyKey } });
    if (existing) return existing;

    return prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
      let reservedRelease = 0;
      if (input.reservationTxnId) {
        const res = await tx.walletTransaction.findUnique({
          where: { id: input.reservationTxnId },
        });
        if (res?.metadata && typeof res.metadata === "object" && "reservedCents" in res.metadata) {
          reservedRelease = Number((res.metadata as { reservedCents?: number }).reservedCents ?? 0);
        }
      }

      // Atomic decrement; the returned row is the source of truth for the ledger.
      const charged = await tx.wallet.update({
        where: { id: w.id },
        data: { balanceCents: { decrement: input.chargeCents } },
      });
      const after = charged.balanceCents;
      const before = after + input.chargeCents;
      if (reservedRelease > 0) {
        const released = await tx.wallet.updateMany({
          where: { id: w.id, reservedCents: { gte: reservedRelease } },
          data: { reservedCents: { decrement: reservedRelease } },
        });
        if (released.count === 0) {
          await tx.wallet.update({ where: { id: w.id }, data: { reservedCents: 0 } });
        }
      }

      if (reservedRelease > 0) {
        await tx.walletTransaction.create({
          data: {
            walletId: w.id,
            type: "RELEASE",
            amountCents: reservedRelease,
            balanceBeforeCents: before,
            balanceAfterCents: before,
            currency: w.currency,
            referenceType: "Call",
            referenceId: input.callId,
            description: "Release unused call reservation",
            createdById: input.actorId ?? null,
            idempotencyKey: `release:${input.callId}`,
            metadata: { reservedCents: reservedRelease },
          },
        });
      }

      return tx.walletTransaction.create({
        data: {
          walletId: w.id,
          type: "CALL_CHARGE",
          amountCents: -input.chargeCents,
          balanceBeforeCents: before,
          balanceAfterCents: after,
          currency: w.currency,
          referenceType: "Call",
          referenceId: input.callId,
          description: `Call charge €${(input.chargeCents / 100).toFixed(4)}`,
          createdById: input.actorId ?? null,
          idempotencyKey,
        },
      });
    });
  }

  async releaseReservation(input: {
    organizationId: string;
    callId: string;
    reservationTxnId?: string | null;
  }) {
    if (!input.reservationTxnId) return null;
    const idempotencyKey = `release:${input.callId}`;
    const existing = await prisma.walletTransaction.findUnique({ where: { idempotencyKey } });
    if (existing) return existing;

    const wallet = await this.ensureWallet(input.organizationId);
    const res = await prisma.walletTransaction.findUnique({
      where: { id: input.reservationTxnId },
    });
    const reservedRelease =
      res?.metadata && typeof res.metadata === "object" && "reservedCents" in res.metadata
        ? Number((res.metadata as { reservedCents?: number }).reservedCents ?? 0)
        : 0;
    if (reservedRelease <= 0) return null;

    return prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
      const released = await tx.wallet.updateMany({
        where: { id: w.id, reservedCents: { gte: reservedRelease } },
        data: { reservedCents: { decrement: reservedRelease } },
      });
      if (released.count === 0) {
        await tx.wallet.update({ where: { id: w.id }, data: { reservedCents: 0 } });
      }
      return tx.walletTransaction.create({
        data: {
          walletId: w.id,
          type: "RELEASE",
          amountCents: reservedRelease,
          balanceBeforeCents: w.balanceCents,
          balanceAfterCents: w.balanceCents,
          currency: w.currency,
          referenceType: "Call",
          referenceId: input.callId,
          description: "Release call reservation (no charge)",
          idempotencyKey,
          metadata: { reservedCents: reservedRelease },
        },
      });
    });
  }

  private async audit(
    userId: string,
    organizationId: string,
    action: string,
    entityId: string,
    details: Record<string, unknown>,
  ) {
    try {
      const admin = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (!admin) return;
      await prisma.auditLog.create({
        data: {
          userId,
          userEmail: admin.email,
          organizationId,
          action,
          entityType: "WalletTransaction",
          entityId,
          details: details as object,
        },
      });
    } catch {
      /* non-critical */
    }
  }
}
