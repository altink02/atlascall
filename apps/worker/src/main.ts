/**
 * Background worker process (BullMQ consumers land in Phase 3+).
 * Foundation: process boots and reports readiness.
 */
console.log(
  JSON.stringify({
    service: "atlascall-worker",
    status: "idle",
    message: "Worker scaffold ready — queues not yet attached",
    at: new Date().toISOString(),
  }),
);

// Keep process alive in dev so compose/process managers treat it as running.
if (process.env.WORKER_KEEPALIVE === "true") {
  setInterval(() => {
    /* heartbeat placeholder */
  }, 60_000);
}
