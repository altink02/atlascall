import { Injectable, Optional, Inject } from "@nestjs/common";
import { createHmac } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { JobsService } from "../jobs/jobs.service.js";

const prisma = new PrismaClient();

@Injectable()
export class WebhooksService {
  constructor(@Optional() @Inject(JobsService) private readonly jobs?: JobsService) {}

  async deliverOnce(input: {
    endpointId: string;
    event: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
  }) {
    const endpoint = await prisma.webhookEndpoint.findUnique({ where: { id: input.endpointId } });
    if (!endpoint || endpoint.status !== "active") {
      return { success: false, lastError: "endpoint inactive or missing" };
    }

    const existing = await prisma.webhookDelivery.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing?.success) {
      return { success: true, delivery: existing, replayed: true };
    }

    const body = JSON.stringify({
      id: input.idempotencyKey,
      event: input.event,
      createdAt: new Date().toISOString(),
      data: input.payload,
    });
    const signature = createHmac("sha256", endpoint.secretHash).update(body).digest("hex");
    let statusCode: number | null = null;
    let success = false;
    let lastError: string | null = null;
    try {
      const res = await fetch(endpoint.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-atlascall-signature": signature,
          "x-atlascall-event": input.event,
        },
        body,
        signal: AbortSignal.timeout(8_000),
      });
      statusCode = res.status;
      success = res.ok;
      if (!res.ok) lastError = `HTTP ${res.status}`;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }

    const delivery = existing
      ? await prisma.webhookDelivery.update({
          where: { id: existing.id },
          data: {
            statusCode,
            success,
            attempts: { increment: 1 },
            lastError,
            deliveredAt: success ? new Date() : existing.deliveredAt,
            payloadJson: input.payload as object,
          },
        })
      : await prisma.webhookDelivery.create({
          data: {
            endpointId: endpoint.id,
            event: input.event,
            payloadJson: input.payload as object,
            statusCode,
            success,
            attempts: 1,
            lastError,
            idempotencyKey: input.idempotencyKey,
            deliveredAt: success ? new Date() : null,
          },
        });

    return { success, delivery, lastError };
  }

  async dispatch(input: {
    organizationId: string | null;
    event: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
  }) {
    const endpoints = await prisma.webhookEndpoint.findMany({
      where: {
        status: "active",
        events: { has: input.event },
        OR: [
          { organizationId: input.organizationId },
          ...(input.organizationId ? [{ organizationId: null as string | null }] : []),
        ],
      },
    });

    let last = null;
    for (const endpoint of endpoints) {
      const deliveryKey = `${input.idempotencyKey}:${endpoint.id}`;
      const result = await this.deliverOnce({
        endpointId: endpoint.id,
        event: input.event,
        payload: input.payload,
        idempotencyKey: deliveryKey,
      });
      last = result.delivery ?? null;

      if (!result.success && this.jobs) {
        await this.jobs
          .enqueue({
            queue: "webhooks",
            jobType: "webhook_retry",
            payload: {
              endpointId: endpoint.id,
              event: input.event,
              payload: input.payload,
              idempotencyKey: deliveryKey,
            },
            runAfter: new Date(Date.now() + 30_000),
            maxAttempts: 5,
            idempotencyKey: `retry:${deliveryKey}`,
          })
          .catch(() => undefined);
      }
    }
    return last;
  }
}
