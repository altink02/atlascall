import { PrismaClient } from "@prisma/client";

/**
 * The single PrismaClient for this process.
 *
 * Historically every service created its own client (`const prisma = new
 * PrismaClient()` in ~49 files). Each instance owns a connection pool, so a
 * single API node could open hundreds of Postgres connections and exhaust the
 * database's `max_connections`; instances were also never torn down. Importing
 * this module instead guarantees one pool, one lifecycle, and one place to add
 * logging/metrics.
 *
 * Cached on `globalThis` so `tsx watch` hot restarts reuse the connection pool
 * instead of leaking a new one per reload.
 */
const globalForPrisma = globalThis as unknown as { __atlascallPrisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.__atlascallPrisma ??
  new PrismaClient(
    process.env.PRISMA_LOG_QUERIES === "true"
      ? { log: [{ emit: "event", level: "query" }, "warn", "error"] }
      : undefined,
  );

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__atlascallPrisma = prisma;
}
