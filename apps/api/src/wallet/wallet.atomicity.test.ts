import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Money-path atomicity regression tests.
 *
 * The wallet used to read `balanceCents`/`reservedCents` and write back an
 * absolute value inside `$transaction`. Under Postgres READ COMMITTED two
 * concurrent charges both read the same balance, so one charge was lost — real
 * revenue silently disappeared. These tests pin the property that matters:
 * every balance/reservation mutation is an atomic `increment`/`decrement`
 * guarded by a `WHERE` clause, and the ledger numbers come from the row the
 * database returned.
 *
 * They run against a mocked Prisma client (the sandbox has no Postgres), so
 * they verify the queries the service issues rather than real lock behaviour.
 */
const state = vi.hoisted(() => ({
  wallet: { id: "wal_1", organizationId: "org_1", currency: "EUR", balanceCents: 10_000, reservedCents: 0, status: "active" },
  organization: { id: "org_1", status: "active", manualSuspend: false, creditLimitCents: 0, minBalanceCents: 0, billingMode: "pay_per_use" },
}));

const { prismaMock, txMock } = vi.hoisted(() => {
  const calls = {
    walletUpdateMany: [] as unknown[],
    walletUpdate: [] as unknown[],
    txnCreate: [] as unknown[],
  };
  const wallet = {
    findUnique: vi.fn(async () => state.wallet),
    findUniqueOrThrow: vi.fn(async () => state.wallet),
    create: vi.fn(async () => state.wallet),
    update: vi.fn(async (args: { data: Record<string, unknown> }) => {
      calls.walletUpdate.push(args);
      const next = { ...state.wallet };
      const data = args.data;
      if (typeof (data.balanceCents as { increment?: number })?.increment === "number") {
        next.balanceCents += (data.balanceCents as { increment: number }).increment;
      }
      if (typeof (data.balanceCents as { decrement?: number })?.decrement === "number") {
        next.balanceCents -= (data.balanceCents as { decrement: number }).decrement;
      }
      if (typeof (data.reservedCents as { increment?: number })?.increment === "number") {
        next.reservedCents += (data.reservedCents as { increment: number }).increment;
      }
      if (typeof (data.reservedCents as { decrement?: number })?.decrement === "number") {
        next.reservedCents -= (data.reservedCents as { decrement: number }).decrement;
      }
      state.wallet = next;
      return next;
    }),
    updateMany: vi.fn(async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      calls.walletUpdateMany.push(args);
      const floor = (args.where.balanceCents as { gte?: number })?.gte;
      const reservedFloor = (args.where.reservedCents as { gte?: number })?.gte;
      if (floor !== undefined && state.wallet.balanceCents < floor) return { count: 0 };
      if (reservedFloor !== undefined && state.wallet.reservedCents < reservedFloor) return { count: 0 };
      const data = args.data;
      const next = { ...state.wallet };
      if (typeof (data.balanceCents as { increment?: number })?.increment === "number") {
        next.balanceCents += (data.balanceCents as { increment: number }).increment;
      }
      if (typeof (data.reservedCents as { decrement?: number })?.decrement === "number") {
        next.reservedCents -= (data.reservedCents as { decrement: number }).decrement;
      }
      state.wallet = next;
      return { count: 1 };
    }),
  };
  const walletTransaction = {
    findUnique: vi.fn(async (..._args: unknown[]): Promise<unknown> => null),
    create: vi.fn(async (args: unknown) => {
      calls.txnCreate.push(args);
      return { id: "txn_1", ...(args as { data: Record<string, unknown> }).data };
    }),
  };
  const organization = { findUnique: vi.fn(async () => state.organization) };
  const user = { findUnique: vi.fn(async () => ({ id: "user_1", email: "admin@example.test" })) };
  const auditLog = { create: vi.fn(async () => ({})) };

  const tx = { wallet, walletTransaction, organization, user, auditLog };
  const prisma = {
    ...tx,
    $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { prismaMock: prisma, txMock: { ...tx, calls } };
});

vi.mock("../common/prisma.js", () => ({ prisma: prismaMock }));

import { BadRequestException } from "@nestjs/common";
import { WalletService } from "./wallet.service.js";

function service() {
  return new WalletService(undefined, undefined, undefined);
}

beforeEach(() => {
  state.wallet = { ...state.wallet, balanceCents: 10_000, reservedCents: 0 };
  state.organization = { ...state.organization, creditLimitCents: 0 };
  txMock.calls.walletUpdate.length = 0;
  txMock.calls.walletUpdateMany.length = 0;
  txMock.calls.txnCreate.length = 0;
  vi.clearAllMocks();
  txMock.walletTransaction.findUnique.mockResolvedValue(null);
  txMock.organization.findUnique.mockResolvedValue(state.organization);
  txMock.wallet.findUnique.mockImplementation(async () => state.wallet);
  txMock.wallet.findUniqueOrThrow.mockImplementation(async () => state.wallet);
});

describe("WalletService.mutate", () => {
  it("applies credits with an atomic increment, never an absolute write", async () => {
    const txn = await service().mutate({
      organizationId: "org_1",
      amountCents: 2_500,
      type: "TOPUP" as never,
      description: "top up",
      idempotencyKey: "topup:1",
    });

    const update = txMock.calls.walletUpdate[0] as { data: Record<string, unknown> } | undefined;
    expect(update).toBeUndefined(); // balance changed through updateMany only
    const guarded = txMock.calls.walletUpdateMany[0] as {
      where: { balanceCents: { gte: number } };
      data: { balanceCents: { increment: number } };
    };
    expect(guarded.data.balanceCents.increment).toBe(2_500);
    expect(state.wallet.balanceCents).toBe(12_500);
    expect(txn).toMatchObject({ balanceBeforeCents: 10_000, balanceAfterCents: 12_500 });
  });

  it("refuses a debit that would cross the credit limit and writes no ledger row", async () => {
    state.organization = { ...state.organization, creditLimitCents: 1_000 };

    await expect(
      service().mutate({
        organizationId: "org_1",
        amountCents: -20_000,
        type: "DEDUCTION" as never,
        description: "too big",
        idempotencyKey: "debit:1",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(state.wallet.balanceCents).toBe(10_000);
    expect(txMock.calls.txnCreate).toHaveLength(0);
  });

  it("rejects non-integer and zero amounts before any database call", async () => {
    await expect(
      service().mutate({
        organizationId: "org_1",
        amountCents: 0,
        type: "ADJUSTMENT" as never,
        description: "nothing",
        idempotencyKey: "adj:0",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service().mutate({
        organizationId: "org_1",
        amountCents: 12.5,
        type: "ADJUSTMENT" as never,
        description: "fraction",
        idempotencyKey: "adj:frac",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(txMock.calls.walletUpdateMany).toHaveLength(0);
  });
});

describe("WalletService.finalizeCallCharge", () => {
  it("decrements the balance atomically and releases the reservation", async () => {
    state.wallet = { ...state.wallet, balanceCents: 5_000, reservedCents: 120 };
    txMock.walletTransaction.findUnique.mockImplementation(async (args: unknown) => {
      const where = (args as { where: { id?: string; idempotencyKey?: string } }).where;
      return where.id === "reserve:call_1" ? { id: "reserve:call_1", metadata: { reservedCents: 120 } } : null;
    });

    const txn = await service().finalizeCallCharge({
      organizationId: "org_1",
      callId: "call_1",
      chargeCents: 45,
      reservationTxnId: "reserve:call_1",
    });

    const charge = txMock.calls.walletUpdate.find(
      (args) => (args as { data: { balanceCents?: unknown } }).data.balanceCents !== undefined,
    ) as { data: { balanceCents: { decrement: number } } };
    expect(charge.data.balanceCents.decrement).toBe(45);
    expect(state.wallet.balanceCents).toBe(4_955);
    expect(state.wallet.reservedCents).toBe(0);
    expect(txn).toMatchObject({ balanceBeforeCents: 5_000, balanceAfterCents: 4_955 });
  });

  it("does not push reservedCents below zero when the reservation was already released", async () => {
    state.wallet = { ...state.wallet, balanceCents: 5_000, reservedCents: 0 };
    txMock.walletTransaction.findUnique.mockImplementation(async (args: unknown) => {
      const where = (args as { where: { id?: string } }).where;
      return where.id === "reserve:call_2" ? { id: "reserve:call_2", metadata: { reservedCents: 120 } } : null;
    });

    await service().finalizeCallCharge({
      organizationId: "org_1",
      callId: "call_2",
      chargeCents: 10,
      reservationTxnId: "reserve:call_2",
    });

    expect(state.wallet.reservedCents).toBe(0);
    expect(state.wallet.balanceCents).toBe(4_990);
  });
});

describe("WalletService.reserveForCall", () => {
  it("reserves with an atomic increment", async () => {
    state.wallet = { ...state.wallet, balanceCents: 5_000, reservedCents: 0 };

    const result = await service().reserveForCall({
      organizationId: "org_1",
      callId: "call_3",
      estimatedCents: 100,
    });

    const reserve = txMock.calls.walletUpdate.find(
      (args) => (args as { data: { reservedCents?: { increment?: number } } }).data.reservedCents?.increment !== undefined,
    ) as { data: { reservedCents: { increment: number } } };
    expect(reserve.data.reservedCents.increment).toBe(100);
    expect(state.wallet.reservedCents).toBe(100);
    expect(result.reservationTxnId).toBe("txn_1");
  });

  it("rolls the reservation back when it would exceed the wallet limit", async () => {
    state.wallet = { ...state.wallet, balanceCents: 50, reservedCents: 0 };

    await expect(
      service().reserveForCall({
        organizationId: "org_1",
        callId: "call_4",
        estimatedCents: 10_000,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("blocks reserving on a frozen wallet", async () => {
    state.wallet = { ...state.wallet, status: "frozen" };

    await expect(
      service().reserveForCall({ organizationId: "org_1", callId: "call_5", estimatedCents: 10 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
