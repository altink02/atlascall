/** Fast empty 5xx = API still waking. Long empty 5xx = SIP/proxy timeout — do not double-dial. */
export function shouldRetryEmptyUpstream(opts: {
  status: number;
  elapsedMs: number;
  body: string;
  maxElapsedMs?: number;
}): boolean {
  if (opts.body.trim()) return false;
  if (opts.elapsedMs >= (opts.maxElapsedMs ?? 12_000)) return false;
  return opts.status === 0 || opts.status >= 500;
}

/** Retry connection errors, but not a full request-timeout abort. */
export function shouldRetryUpstreamFailure(opts: {
  timedOut: boolean;
  elapsedMs: number;
  timeoutMs: number;
}): boolean {
  if (opts.timedOut && opts.elapsedMs >= Math.max(0, opts.timeoutMs - 1500)) return false;
  return true;
}

/** Cloudflare / bot walls in front of Render return HTML instead of JSON. */
export function isUpstreamChallengePage(body: string): boolean {
  const sample = body.slice(0, 800).toLowerCase();
  return (
    sample.includes("just a moment") ||
    sample.includes("cf-challenge") ||
    sample.includes("challenge-platform") ||
    sample.includes("attention required")
  );
}

const UPSTREAM_UA =
  "Mozilla/5.0 (compatible; AtlasCallServer/1.0; +https://www.chezrelaisak.online)";

function withUpstreamHeaders(init: RequestInit): RequestInit {
  const headers = new Headers(init.headers);
  if (!headers.has("User-Agent")) headers.set("User-Agent", UPSTREAM_UA);
  if (!headers.has("Accept")) headers.set("Accept", "application/json, text/plain, */*");
  return { ...init, headers };
}

export async function wakeTelephonyApi(apiBase: string, timeoutMs = 25_000): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(
      `${apiBase}/health/live`,
      withUpstreamHeaders({ cache: "no-store", signal: controller.signal }),
    );
  } catch {
    /* Render may still be booting; the following POST retries. */
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchTelephonyUpstream(
  url: string,
  init: RequestInit,
  opts: { timeoutMs: number; retryWaitMs?: number },
): Promise<Response> {
  const retryWaitMs = opts.retryWaitMs ?? 8_000;
  const prepared = withUpstreamHeaders(init);

  const attempt = async (): Promise<{ res: Response; body: string; elapsed: number }> => {
    const started = Date.now();
    const controller = new AbortController();
    const userSignal = prepared.signal;
    const onAbort = () => controller.abort();
    if (userSignal) {
      if (userSignal.aborted) controller.abort();
      else userSignal.addEventListener("abort", onAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
    try {
      const res = await fetch(url, { ...prepared, signal: controller.signal, cache: "no-store" });
      const body = await res.text();
      return { res, body, elapsed: Date.now() - started };
    } finally {
      clearTimeout(timer);
      userSignal?.removeEventListener("abort", onAbort);
    }
  };

  const firstStarted = Date.now();
  let first: { res: Response; body: string; elapsed: number };
  try {
    first = await attempt();
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    if (
      !shouldRetryUpstreamFailure({
        timedOut,
        elapsedMs: Date.now() - firstStarted,
        timeoutMs: opts.timeoutMs,
      })
    ) {
      throw err;
    }
    await sleep(retryWaitMs);
    const second = await attempt();
    return new Response(second.body, {
      status: second.res.status,
      headers: second.res.headers,
    });
  }

  if (isUpstreamChallengePage(first.body)) {
    await sleep(retryWaitMs);
    const second = await attempt();
    if (isUpstreamChallengePage(second.body)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "UPSTREAM_BLOCKED",
            message:
              "API host is behind a bot challenge (Cloudflare). Allow server traffic to atlascall-api.onrender.com or disable Bot Fight Mode, then retry.",
          },
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(second.body, {
      status: second.res.status,
      headers: second.res.headers,
    });
  }

  if (
    shouldRetryEmptyUpstream({
      status: first.res.status,
      elapsedMs: first.elapsed,
      body: first.body,
    })
  ) {
    await sleep(retryWaitMs);
    const second = await attempt();
    return new Response(second.body, {
      status: second.res.status,
      headers: second.res.headers,
    });
  }

  return new Response(first.body, {
    status: first.res.status,
    headers: first.res.headers,
  });
}
