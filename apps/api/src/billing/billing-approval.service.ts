import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { PrismaClient, type BillingApprovalStatus, type PlanCode } from "@prisma/client";
import { WalletService } from "../wallet/wallet.service.js";
import { isAllowedWalletTopupAmount } from "./billing-amounts.js";

const prisma = new PrismaClient();

@Injectable()
export class BillingApprovalService {
  constructor(
    @Optional() @Inject(WalletService) private readonly wallets?: WalletService,
  ) {}

  async listForOrg(organizationId: string, status?: BillingApprovalStatus) {
    return prisma.billingApprovalRequest.findMany({
      where: {
        organizationId,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async listPlatform(status?: BillingApprovalStatus) {
    return prisma.billingApprovalRequest.findMany({
      where: status ? { status } : { status: { in: ["pending", "awaiting_approval"] } },
      orderBy: { createdAt: "asc" },
      take: 200,
      include: {
        organization: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async requestWalletTopup(input: {
    organizationId: string;
    amountCents: number;
    requestedById?: string;
    note?: string;
  }) {
    if (!isAllowedWalletTopupAmount(input.amountCents)) {
      throw new BadRequestException({
        code: "INVALID_AMOUNT",
        message: "Amount must be one of the allowed top-up tiers",
      });
    }
    return prisma.billingApprovalRequest.create({
      data: {
        organizationId: input.organizationId,
        kind: "wallet_topup",
        status: "pending",
        amountCents: input.amountCents,
        currency: "EUR",
        requestedById: input.requestedById ?? null,
        note: input.note?.trim() ? input.note.trim() : null,
      },
    });
  }

  async requestPlanChange(input: {
    organizationId: string;
    planCode: PlanCode;
    requestedById?: string;
    note?: string;
  }) {
    return prisma.billingApprovalRequest.create({
      data: {
        organizationId: input.organizationId,
        kind: "plan_change",
        status: "pending",
        planCode: input.planCode,
        currency: "EUR",
        requestedById: input.requestedById ?? null,
        note: input.note?.trim() ? input.note.trim() : null,
      },
    });
  }

  /** Stripe (or bank) paid — queue for admin; never credits wallet here. */
  async markPaidAwaitingApproval(input: {
    stripeSessionId: string;
    organizationId: string;
    kind: "wallet_topup" | "plan_change";
    amountCents?: number;
    planCode?: PlanCode;
    requestedById?: string | null;
  }) {
    const existing = await prisma.billingApprovalRequest.findUnique({
      where: { stripeSessionId: input.stripeSessionId },
    });
    if (existing) {
      if (existing.status === "approved" || existing.status === "rejected") return existing;
      return prisma.billingApprovalRequest.update({
        where: { id: existing.id },
        data: { status: "awaiting_approval" },
      });
    }
    return prisma.billingApprovalRequest.create({
      data: {
        organizationId: input.organizationId,
        kind: input.kind,
        status: "awaiting_approval",
        amountCents: input.amountCents ?? null,
        planCode: input.planCode ?? null,
        currency: "EUR",
        stripeSessionId: input.stripeSessionId,
        requestedById: input.requestedById ?? null,
        note: "Paid via Stripe — awaiting platform approval",
      },
    });
  }

  async approve(
    id: string,
    reviewerId: string,
    opts?: { reviewNote?: string; paymentRef?: string },
  ) {
    const row = await prisma.billingApprovalRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: "NOT_FOUND", message: "Request not found" });
    if (row.status === "approved") return row;
    if (row.status === "rejected" || row.status === "cancelled") {
      throw new BadRequestException({
        code: "NOT_APPROVABLE",
        message: `Cannot approve a ${row.status} request`,
      });
    }

    if (row.kind === "wallet_topup") {
      if (!this.wallets) {
        throw new BadRequestException({ code: "WALLET_UNAVAILABLE", message: "Wallet service missing" });
      }
      const amount = row.amountCents;
      if (!amount || amount <= 0) {
        throw new BadRequestException({ code: "INVALID_AMOUNT", message: "Top-up amount missing" });
      }
      const txn = await this.wallets.creditStripeTopup({
        organizationId: row.organizationId,
        amountCents: amount,
        stripeSessionId: row.stripeSessionId ?? `manual:${row.id}`,
        actorUserId: reviewerId,
        currency: row.currency.toLowerCase(),
      });
      return prisma.billingApprovalRequest.update({
        where: { id },
        data: {
          status: "approved",
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          reviewNote: opts?.reviewNote?.trim() || null,
          paymentRef: opts?.paymentRef?.trim() || row.paymentRef,
          walletTransactionId: txn.id,
        },
      });
    }

    // plan_change
    const planCode = row.planCode ?? "growth";
    await prisma.subscription.upsert({
      where: { organizationId: row.organizationId },
      create: {
        organizationId: row.organizationId,
        planCode,
        status: "active",
        seatsUsed: 0,
        didsUsed: 0,
        minutesUsed: 0,
      },
      update: { planCode, status: "active" },
    });
    return prisma.billingApprovalRequest.update({
      where: { id },
      data: {
        status: "approved",
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewNote: opts?.reviewNote?.trim() || null,
        paymentRef: opts?.paymentRef?.trim() || row.paymentRef,
      },
    });
  }

  async reject(id: string, reviewerId: string, reviewNote?: string) {
    const row = await prisma.billingApprovalRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: "NOT_FOUND", message: "Request not found" });
    if (row.status === "approved") {
      throw new ForbiddenException({
        code: "ALREADY_APPROVED",
        message: "Already approved — reverse via wallet deduct if needed",
      });
    }
    return prisma.billingApprovalRequest.update({
      where: { id },
      data: {
        status: "rejected",
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewNote: reviewNote?.trim() || null,
      },
    });
  }

  /** Admin marks unpaid pending request as paid (bank transfer) without Stripe. */
  async markPaidManual(id: string, reviewerId: string, paymentRef: string) {
    const row = await prisma.billingApprovalRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: "NOT_FOUND", message: "Request not found" });
    if (row.status !== "pending" && row.status !== "awaiting_approval") {
      throw new BadRequestException({ code: "BAD_STATUS", message: `Cannot mark paid from ${row.status}` });
    }
    return prisma.billingApprovalRequest.update({
      where: { id },
      data: {
        status: "awaiting_approval",
        paymentRef: paymentRef.trim(),
        reviewedById: reviewerId,
        note: row.note ? `${row.note} · marked paid` : "Marked paid by platform",
      },
    });
  }
}
