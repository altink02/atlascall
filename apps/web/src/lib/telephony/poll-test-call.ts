/** Phases where we still need server status (setup only — not mid-talk). */
export const TEST_CALL_SETUP_PHASES = new Set([
  "initiating",
  "connecting",
  "ringing",
  "queued",
  "dialing",
]);

export const TEST_CALL_TERMINAL_PHASES = new Set([
  "ended",
  "failed",
  "completed",
  "busy",
  "no_answer",
  "cancelled",
]);

type PollOptions = {
  callId: string;
  /** Return false to stop the loop. */
  onStatus: (
    status: string,
    payload: {
      detail?: string | null;
      diagnostic?: { message?: string; operatorAction?: string } | null;
    },
  ) => boolean | void;
  intervalMs?: number;
  signal?: AbortSignal;
};

/**
 * Sequential status poller — never overlaps requests (avoids Vercel Hobby 429s).
 * Backs off on 429/5xx. Stops on terminal phases or when onStatus returns false.
 */
export async function pollTestCallStatus(options: PollOptions): Promise<void> {
  const intervalMs = options.intervalMs ?? 2500;
  let delay = intervalMs;
  const { callId, onStatus, signal } = options;

  while (!signal?.aborted) {
    try {
      const res = await fetch(`/api/telephony/test-call/${encodeURIComponent(callId)}`, {
        cache: "no-store",
        ...(signal ? { signal } : {}),
      });

      if (res.status === 429 || res.status >= 500) {
        delay = Math.min(delay * 1.75, 15_000);
        await sleep(delay, signal);
        continue;
      }

      if (!res.ok) {
        delay = Math.min(delay * 1.5, 12_000);
        await sleep(delay, signal);
        continue;
      }

      const json = (await res.json().catch(() => null)) as {
        data?: {
          status?: string;
          detail?: string | null;
          diagnostic?: { message?: string; operatorAction?: string } | null;
        };
      } | null;
      const status = json?.data?.status?.trim();
      if (!status) {
        await sleep(delay, signal);
        continue;
      }

      delay = intervalMs;
      const cont = onStatus(status, {
        detail: json?.data?.detail ?? null,
        diagnostic: json?.data?.diagnostic ?? null,
      });
      if (cont === false || TEST_CALL_TERMINAL_PHASES.has(status)) return;
      if (!TEST_CALL_SETUP_PHASES.has(status)) return;

      await sleep(delay, signal);
    } catch (err) {
      if (signal?.aborted) return;
      if (err instanceof DOMException && err.name === "AbortError") return;
      delay = Math.min(delay * 1.5, 12_000);
      await sleep(delay, signal);
    }
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const t = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
