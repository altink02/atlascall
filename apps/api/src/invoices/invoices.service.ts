import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type LineItem = { type: string; description: string; amountCents: number };

@Injectable()
export class InvoicesService {
  async listForOrg(organizationId: string | null, limit = 50) {
    return prisma.invoice.findMany({
      where: organizationId ? { organizationId } : {},
      orderBy: { createdAt: "desc" },
      take: Math.min(200, Math.max(1, limit)),
      include: {
        organization: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async get(id: string, organizationId?: string | null) {
    const inv = await prisma.invoice.findUnique({
      where: { id },
      include: { organization: { select: { id: true, name: true, slug: true } } },
    });
    if (!inv) throw new NotFoundException({ code: "NOT_FOUND", message: "Invoice not found" });
    if (organizationId && inv.organizationId !== organizationId) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "Invoice not found" });
    }
    return inv;
  }

  private async nextNumber(now = new Date()) {
    const y = now.getUTCFullYear();
    const prefix = `INV-${y}-`;
    const latest = await prisma.invoice.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: "desc" },
      select: { number: true },
    });
    let seq = 1;
    if (latest?.number) {
      const n = Number(latest.number.slice(prefix.length));
      if (Number.isFinite(n)) seq = n + 1;
    }
    return `${prefix}${String(seq).padStart(5, "0")}`;
  }

  /**
   * Build a statement from wallet ledger for the period + optional plan fee.
   * Does not move money — wallet remains source of truth.
   */
  async generate(input: {
    organizationId: string;
    periodStart: string;
    periodEnd: string;
    includePlanFee?: boolean;
    notes?: string | null;
    createdById: string;
    issue?: boolean;
  }) {
    const periodStart = new Date(input.periodStart);
    const periodEnd = new Date(input.periodEnd);
    if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime())) {
      throw new BadRequestException({ code: "INVALID_PERIOD", message: "Invalid period dates" });
    }
    if (periodEnd <= periodStart) {
      throw new BadRequestException({
        code: "INVALID_PERIOD",
        message: "periodEnd must be after periodStart",
      });
    }

    const org = await prisma.organization.findUnique({
      where: { id: input.organizationId },
      include: {
        wallet: true,
        subscription: true,
      },
    });
    if (!org) throw new NotFoundException({ code: "ORG_NOT_FOUND", message: "Organization not found" });

    const wallet = org.wallet;
    const txns = wallet
      ? await prisma.walletTransaction.findMany({
          where: {
            walletId: wallet.id,
            createdAt: { gte: periodStart, lt: periodEnd },
          },
          select: { type: true, amountCents: true, description: true },
        })
      : [];

    let usageCents = 0;
    let creditsCents = 0;
    for (const t of txns) {
      if (t.type === "CALL_CHARGE" || t.type === "MANUAL_DEBIT") {
        usageCents += Math.abs(t.amountCents < 0 ? t.amountCents : 0);
      }
      if (t.type === "TOPUP" || t.type === "BONUS" || t.type === "MANUAL_CREDIT" || t.type === "REFUND") {
        creditsCents += t.amountCents > 0 ? t.amountCents : 0;
      }
    }

    let planFeeCents = 0;
    let planLabel = "—";
    if (input.includePlanFee !== false && org.subscription?.planCode) {
      const plan = await prisma.plan.findUnique({
        where: { code: org.subscription.planCode },
      });
      if (plan) {
        planFeeCents = plan.priceCents;
        planLabel = plan.name;
      }
    }

    const lineItems: LineItem[] = [];
    if (usageCents > 0) {
      lineItems.push({
        type: "usage",
        description: "Call / usage charges (wallet)",
        amountCents: usageCents,
      });
    }
    if (planFeeCents > 0) {
      lineItems.push({
        type: "plan",
        description: `Plan fee (${planLabel})`,
        amountCents: planFeeCents,
      });
    }
    if (creditsCents > 0) {
      lineItems.push({
        type: "credits",
        description: "Wallet credits received in period",
        amountCents: -creditsCents,
      });
    }

    const subtotalCents = usageCents + planFeeCents;
    const taxCents = 0;
    const totalCents = Math.max(0, subtotalCents - creditsCents + taxCents);
    const number = await this.nextNumber();
    const issue = input.issue !== false;

    return prisma.invoice.create({
      data: {
        number,
        organizationId: input.organizationId,
        status: issue ? (totalCents === 0 ? "paid" : "issued") : "draft",
        currency: org.currency || "EUR",
        periodStart,
        periodEnd,
        subtotalCents,
        usageCents,
        planFeeCents,
        creditsCents,
        taxCents,
        totalCents,
        notes: input.notes?.trim() || null,
        lineItems: lineItems as object[],
        paidAt: issue && totalCents === 0 ? new Date() : null,
        createdById: input.createdById,
      },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async markPaid(id: string) {
    const inv = await prisma.invoice.findUnique({ where: { id } });
    if (!inv) throw new NotFoundException({ code: "NOT_FOUND", message: "Invoice not found" });
    if (inv.status === "void") {
      throw new BadRequestException({ code: "VOID", message: "Cannot pay a void invoice" });
    }
    return prisma.invoice.update({
      where: { id },
      data: { status: "paid", paidAt: new Date() },
    });
  }

  async void(id: string) {
    const inv = await prisma.invoice.findUnique({ where: { id } });
    if (!inv) throw new NotFoundException({ code: "NOT_FOUND", message: "Invoice not found" });
    if (inv.status === "paid") {
      throw new BadRequestException({ code: "PAID", message: "Cannot void a paid invoice" });
    }
    return prisma.invoice.update({
      where: { id },
      data: { status: "void", voidedAt: new Date() },
    });
  }
}
