import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { WalletService } from "../wallet/wallet.service.js";

const prisma = new PrismaClient();

function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

@Injectable()
export class VouchersService {
  constructor(private readonly wallets: WalletService) {}

  async list(limit = 100) {
    return prisma.voucher.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.min(200, Math.max(1, limit)),
      include: { _count: { select: { redemptions: true } } },
    });
  }

  async create(input: {
    code: string;
    creditCents: number;
    maxRedemptions?: number;
    expiresAt?: string | null;
    organizationId?: string | null;
    planCode?: string | null;
    description?: string | null;
    createdById: string;
  }) {
    const code = normalizeCode(input.code);
    if (code.length < 4 || code.length > 40) {
      throw new BadRequestException({ code: "INVALID_CODE", message: "Code must be 4–40 characters" });
    }
    if (!Number.isInteger(input.creditCents) || input.creditCents < 1) {
      throw new BadRequestException({
        code: "INVALID_AMOUNT",
        message: "creditCents must be a positive integer",
      });
    }
    const maxRedemptions = input.maxRedemptions ?? 1;
    if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1) {
      throw new BadRequestException({
        code: "INVALID_LIMIT",
        message: "maxRedemptions must be >= 1",
      });
    }
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException({ code: "INVALID_EXPIRY", message: "Invalid expiresAt" });
    }

    try {
      return await prisma.voucher.create({
        data: {
          code,
          creditCents: input.creditCents,
          maxRedemptions,
          expiresAt,
          organizationId: input.organizationId ?? null,
          planCode: input.planCode ?? null,
          description: input.description?.trim() || null,
          createdById: input.createdById,
          status: "active",
        },
      });
    } catch {
      throw new BadRequestException({ code: "CODE_EXISTS", message: "Voucher code already exists" });
    }
  }

  async setStatus(id: string, status: "active" | "disabled") {
    const row = await prisma.voucher.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: "NOT_FOUND", message: "Voucher not found" });
    if (row.status === "exhausted" && status === "active") {
      throw new BadRequestException({
        code: "EXHAUSTED",
        message: "Exhausted vouchers cannot be re-activated",
      });
    }
    return prisma.voucher.update({ where: { id }, data: { status } });
  }

  /**
   * Redeem voucher into org wallet (BONUS txn). One redemption per org per voucher.
   * Idempotent via idempotencyKey.
   */
  async redeem(input: {
    code: string;
    organizationId: string;
    redeemedById: string;
    idempotencyKey: string;
  }) {
    const code = normalizeCode(input.code);
    if (!input.organizationId) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }

    const existing = await prisma.voucherRedemption.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) {
      return { redemption: existing, replayed: true };
    }

    const voucher = await prisma.voucher.findUnique({ where: { code } });
    if (!voucher) {
      throw new NotFoundException({ code: "VOUCHER_NOT_FOUND", message: "Invalid voucher code" });
    }
    if (voucher.status !== "active") {
      throw new BadRequestException({
        code: "VOUCHER_INACTIVE",
        message: `Voucher is ${voucher.status}`,
      });
    }
    if (voucher.expiresAt && voucher.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({ code: "VOUCHER_EXPIRED", message: "Voucher has expired" });
    }
    if (voucher.organizationId && voucher.organizationId !== input.organizationId) {
      throw new ForbiddenException({
        code: "VOUCHER_ORG_MISMATCH",
        message: "This voucher is not valid for your organization",
      });
    }
    if (voucher.redemptionCount >= voucher.maxRedemptions) {
      await prisma.voucher.update({
        where: { id: voucher.id },
        data: { status: "exhausted" },
      });
      throw new BadRequestException({
        code: "VOUCHER_EXHAUSTED",
        message: "Voucher redemption limit reached",
      });
    }

    const prior = await prisma.voucherRedemption.findUnique({
      where: {
        voucherId_organizationId: {
          voucherId: voucher.id,
          organizationId: input.organizationId,
        },
      },
    });
    if (prior) {
      throw new BadRequestException({
        code: "ALREADY_REDEEMED",
        message: "This organization already redeemed this voucher",
      });
    }

    if (voucher.planCode) {
      const sub = await prisma.subscription.findUnique({
        where: { organizationId: input.organizationId },
        select: { planCode: true },
      });
      if (!sub || sub.planCode !== voucher.planCode) {
        throw new BadRequestException({
          code: "PLAN_REQUIRED",
          message: `Voucher requires plan ${voucher.planCode}`,
        });
      }
    }

    const txn = await this.wallets.mutate({
      organizationId: input.organizationId,
      amountCents: voucher.creditCents,
      type: "BONUS",
      description: `Voucher ${voucher.code}`,
      createdById: input.redeemedById,
      idempotencyKey: `voucher:${voucher.id}:${input.organizationId}`,
      referenceType: "voucher",
      referenceId: voucher.id,
      metadata: { code: voucher.code },
    });

    const redemption = await prisma.$transaction(async (tx) => {
      const updated = await tx.voucher.update({
        where: { id: voucher.id },
        data: {
          redemptionCount: { increment: 1 },
        },
      });
      if (updated.redemptionCount >= updated.maxRedemptions) {
        await tx.voucher.update({
          where: { id: voucher.id },
          data: { status: "exhausted" },
        });
      }
      return tx.voucherRedemption.create({
        data: {
          voucherId: voucher.id,
          organizationId: input.organizationId,
          redeemedById: input.redeemedById,
          walletTxnId: txn.id,
          idempotencyKey: input.idempotencyKey,
        },
      });
    });

    await prisma.auditLog
      .create({
        data: {
          userId: input.redeemedById,
          userEmail: "system",
          organizationId: input.organizationId,
          action: "VOUCHER_REDEEMED",
          entityType: "Voucher",
          entityId: voucher.id,
          details: {
            code: voucher.code,
            creditCents: voucher.creditCents,
            walletTxnId: txn.id,
          },
        },
      })
      .catch(() => undefined);

    return { redemption, walletTxn: txn, creditCents: voucher.creditCents, replayed: false };
  }
}
