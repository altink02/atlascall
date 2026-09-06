import { Injectable } from "@nestjs/common";
import { PrismaClient, type Prisma } from "@prisma/client";

const prisma = new PrismaClient();

export type EnqueueJobInput = {
  queue: string;
  jobType: string;
  payload: Record<string, unknown>;
  runAfter?: Date;
  maxAttempts?: number;
  idempotencyKey?: string;
};

@Injectable()
export class JobsService {
  async enqueue(input: EnqueueJobInput) {
    if (input.idempotencyKey) {
      const existing = await prisma.backgroundJob.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing;
    }
    return prisma.backgroundJob.create({
      data: {
        queue: input.queue,
        jobType: input.jobType,
        payloadJson: input.payload as Prisma.InputJsonValue,
        runAfter: input.runAfter ?? new Date(),
        maxAttempts: input.maxAttempts ?? 5,
        idempotencyKey: input.idempotencyKey ?? null,
        status: "pending",
      },
    });
  }

  /**
   * Claim up to `limit` pending jobs whose runAfter has passed.
   * Uses conditional update so concurrent workers don't double-claim.
   */
  async claim(queue: string, workerId: string, limit = 10) {
    const now = new Date();
    const candidates = await prisma.backgroundJob.findMany({
      where: {
        queue,
        status: { in: ["pending", "failed"] },
        runAfter: { lte: now },
        attempts: { lt: 50 },
      },
      orderBy: { runAfter: "asc" },
      take: limit * 3,
    });

    const claimed = [];
    for (const job of candidates) {
      if (claimed.length >= limit) break;
      if (job.attempts >= job.maxAttempts) {
        await prisma.backgroundJob.update({
          where: { id: job.id },
          data: { status: "dead", lastError: job.lastError ?? "max attempts exceeded" },
        });
        continue;
      }
      const updated = await prisma.backgroundJob.updateMany({
        where: {
          id: job.id,
          status: { in: ["pending", "failed"] },
        },
        data: {
          status: "processing",
          lockedAt: now,
          lockedBy: workerId,
          attempts: { increment: 1 },
        },
      });
      if (updated.count === 1) {
        const row = await prisma.backgroundJob.findUnique({ where: { id: job.id } });
        if (row) claimed.push(row);
      }
    }
    return claimed;
  }

  async complete(id: string) {
    return prisma.backgroundJob.update({
      where: { id },
      data: {
        status: "completed",
        completedAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lastError: null,
      },
    });
  }

  async fail(id: string, error: string, retryDelayMs = 30_000) {
    const job = await prisma.backgroundJob.findUnique({ where: { id } });
    if (!job) return null;
    if (job.attempts >= job.maxAttempts) {
      return prisma.backgroundJob.update({
        where: { id },
        data: {
          status: "dead",
          lastError: error.slice(0, 2000),
          lockedAt: null,
          lockedBy: null,
        },
      });
    }
    return prisma.backgroundJob.update({
      where: { id },
      data: {
        status: "failed",
        lastError: error.slice(0, 2000),
        runAfter: new Date(Date.now() + retryDelayMs * Math.max(1, job.attempts)),
        lockedAt: null,
        lockedBy: null,
      },
    });
  }
}
