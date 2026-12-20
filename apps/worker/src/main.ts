/**
 * AtlasCall background worker — DB-backed queue consumer.
 * Processes webhook retries (and future CDR/billing jobs) without Redis.
 */
import { createHmac, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { purgeExpiredRecordings } from "./recording-purge.js";
import { reclaimExpiredHopperLeases } from "./hopper-reclaim.js";
import { reclaimStaleJobs } from "./job-reclaim.js";

const prisma = new PrismaClient();
const WORKER_ID = `worker-${process.env.HOSTNAME ?? "local"}-${randomUUID().slice(0, 8)}`;
const POLL_MS = Number(process.env.WORKER_POLL_MS ?? 5_000);
const QUEUE = "webhooks";
const PURGE_EVERY_N_TICKS = Math.max(1, Number(process.env.WORKER_PURGE_EVERY_N ?? 12));
const HOPPER_EVERY_N_TICKS = Math.max(1, Number(process.env.WORKER_HOPPER_EVERY_N ?? 3));
const JOB_RECLAIM_EVERY_N_TICKS = Math.max(1, Number(process.env.WORKER_JOB_RECLAIM_EVERY_N ?? 6));
const JOB_STALE_AFTER_MS = Math.max(60_000, Number(process.env.WORKER_JOB_STALE_AFTER_MS ?? 600_000));
let tickCount = 0;

type WebhookRetryPayload = {
  endpointId: string;
  event: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
};

async function claimJobs(limit = 10) {
  const now = new Date();
  const candidates = await prisma.backgroundJob.findMany({
    where: {
      queue: QUEUE,
      status: { in: ["pending", "failed"] },
      runAfter: { lte: now },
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
      where: { id: job.id, status: { in: ["pending", "failed"] } },
      data: {
        status: "processing",
        lockedAt: now,
        lockedBy: WORKER_ID,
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

async function deliverWebhook(payload: WebhookRetryPayload) {
  const endpoint = await prisma.webhookEndpoint.findUnique({ where: { id: payload.endpointId } });
  if (!endpoint || endpoint.status !== "active") {
    throw new Error("endpoint inactive or missing");
  }

  const existing = await prisma.webhookDelivery.findUnique({
    where: { idempotencyKey: payload.idempotencyKey },
  });
  if (existing?.success) return { success: true as const };

  const body = JSON.stringify({
    id: payload.idempotencyKey,
    event: payload.event,
    createdAt: new Date().toISOString(),
    data: payload.payload,
  });
  const signature = createHmac("sha256", endpoint.secretHash).update(body).digest("hex");
  const res = await fetch(endpoint.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-atlascall-signature": signature,
      "x-atlascall-event": payload.event,
    },
    body,
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  if (existing) {
    await prisma.webhookDelivery.update({
      where: { id: existing.id },
      data: {
        success: true,
        statusCode: res.status,
        attempts: { increment: 1 },
        deliveredAt: new Date(),
        lastError: null,
      },
    });
  } else {
    await prisma.webhookDelivery.create({
      data: {
        endpointId: endpoint.id,
        event: payload.event,
        payloadJson: payload.payload as object,
        statusCode: res.status,
        success: true,
        attempts: 1,
        idempotencyKey: payload.idempotencyKey,
        deliveredAt: new Date(),
      },
    });
  }
  return { success: true as const };
}

async function processJob(job: {
  id: string;
  jobType: string;
  payloadJson: unknown;
  attempts: number;
  maxAttempts: number;
}) {
  if (job.jobType !== "webhook_retry") {
    throw new Error(`unknown jobType ${job.jobType}`);
  }
  const payload = job.payloadJson as WebhookRetryPayload;
  await deliverWebhook(payload);
  await prisma.backgroundJob.update({
    where: { id: job.id },
    data: {
      status: "completed",
      completedAt: new Date(),
      lockedAt: null,
      lockedBy: null,
      lastError: null,
    },
  });
}

async function failJob(id: string, error: string, attempts: number, maxAttempts: number) {
  if (attempts >= maxAttempts) {
    await prisma.backgroundJob.update({
      where: { id },
      data: {
        status: "dead",
        lastError: error.slice(0, 2000),
        lockedAt: null,
        lockedBy: null,
      },
    });
    return;
  }
  await prisma.backgroundJob.update({
    where: { id },
    data: {
      status: "failed",
      lastError: error.slice(0, 2000),
      runAfter: new Date(Date.now() + 30_000 * Math.max(1, attempts)),
      lockedAt: null,
      lockedBy: null,
    },
  });
}

async function tick() {
  tickCount += 1;
  if (tickCount % HOPPER_EVERY_N_TICKS === 0) {
    try {
      const result = await reclaimExpiredHopperLeases(prisma);
      if (result.released > 0) {
        console.log(
          JSON.stringify({
            service: "atlascall-worker",
            event: "hopper_reclaim",
            released: result.released,
            at: result.at,
          }),
        );
      }
    } catch (e) {
      console.error(
        JSON.stringify({
          service: "atlascall-worker",
          event: "hopper_reclaim_error",
          error: e instanceof Error ? e.message : String(e),
          at: new Date().toISOString(),
        }),
      );
    }
  }
  if (tickCount % PURGE_EVERY_N_TICKS === 0) {
    try {
      const result = await purgeExpiredRecordings(prisma, { limit: 50 });
      if (result.deleted > 0) {
        console.log(
          JSON.stringify({
            service: "atlascall-worker",
            event: "recording_purge",
            deleted: result.deleted,
            at: new Date().toISOString(),
          }),
        );
      }
    } catch (e) {
      console.error(
        JSON.stringify({
          service: "atlascall-worker",
          event: "recording_purge_error",
          error: e instanceof Error ? e.message : String(e),
          at: new Date().toISOString(),
        }),
      );
    }
  }

  // A worker killed mid-job leaves the row `processing` forever; claimJobs only
  // scans pending/failed, so stale locks must be swept back into the queue.
  if (tickCount % JOB_RECLAIM_EVERY_N_TICKS === 0) {
    try {
      const result = await reclaimStaleJobs(prisma, { staleAfterMs: JOB_STALE_AFTER_MS });
      if (result.requeued > 0) {
        console.log(
          JSON.stringify({
            service: "atlascall-worker",
            event: "job_reclaim",
            requeued: result.requeued,
            at: result.at,
          }),
        );
      }
    } catch (e) {
      console.error(
        JSON.stringify({
          service: "atlascall-worker",
          event: "job_reclaim_error",
          error: e instanceof Error ? e.message : String(e),
          at: new Date().toISOString(),
        }),
      );
    }
  }

  const jobs = await claimJobs(10);
  for (const job of jobs) {
    try {
      await processJob(job);
      console.log(
        JSON.stringify({
          service: "atlascall-worker",
          event: "job_completed",
          jobId: job.id,
          jobType: job.jobType,
          at: new Date().toISOString(),
        }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await failJob(job.id, msg, job.attempts, job.maxAttempts);
      console.log(
        JSON.stringify({
          service: "atlascall-worker",
          event: "job_failed",
          jobId: job.id,
          error: msg,
          at: new Date().toISOString(),
        }),
      );
    }
  }
  return jobs.length;
}

console.log(
  JSON.stringify({
    service: "atlascall-worker",
    status: "starting",
    workerId: WORKER_ID,
    pollMs: POLL_MS,
    queue: QUEUE,
    at: new Date().toISOString(),
  }),
);

async function main() {
  for (;;) {
    try {
      const n = await tick();
      if (n === 0) {
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
    } catch (e) {
      console.error(
        JSON.stringify({
          service: "atlascall-worker",
          status: "tick_error",
          error: e instanceof Error ? e.message : String(e),
          at: new Date().toISOString(),
        }),
      );
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }
}

void main();
