import { Injectable } from "@nestjs/common";
import { createHmac } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

@Injectable()
export class WebhooksService {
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
      const existing = await prisma.webhookDelivery.findUnique({
        where: { idempotencyKey: deliveryKey },
      });
      if (existing) {
        last = existing;
        continue;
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

      last = await prisma.webhookDelivery.create({
        data: {
          endpointId: endpoint.id,
          event: input.event,
          payloadJson: input.payload as object,
          statusCode,
          success,
          attempts: 1,
          lastError,
          idempotencyKey: deliveryKey,
          deliveredAt: success ? new Date() : null,
        },
      });
    }
    return last;
  }
}
