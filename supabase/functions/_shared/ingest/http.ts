/**
 * Polite HTTP: an honest User-Agent, a per-host rate limit, host-wide backoff on 429,
 * timeouts and size limits. No retries against refusals.
 */
import type { Http } from "../sources/types.ts";

export class HttpError extends Error {
  readonly status: number;

  // No parameter properties: scripts run this file with Node type stripping.
  constructor(status: number, url: string) {
    super(`HTTP ${status} from ${new URL(url).host}`);
    this.status = status;
  }
}

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 8 * 1024 * 1024;
/** Requests per second; everything else uses the default. */
const HOST_RATE: Record<string, number> = { "www.instahyre.com": 1 };
const DEFAULT_RATE = 2;
const MAX_PAUSE_MS = 10 * 60_000;

export type HttpOptions = {
  userAgent: string;
  fetch?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export function createHttp(options: HttpOptions): Http {
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const nextSlot = new Map<string, number>();
  const pausedUntil = new Map<string, number>();
  const strikes = new Map<string, number>();

  async function request(url: string, accept: string): Promise<string> {
    const host = new URL(url).host;
    const interval = 1000 / (HOST_RATE[host] ?? DEFAULT_RATE);
    const startAt = Math.max(now(), nextSlot.get(host) ?? 0, pausedUntil.get(host) ?? 0);
    nextSlot.set(host, startAt + interval);
    if (startAt > now()) await sleep(startAt - now());

    const response = await doFetch(url, {
      headers: { "User-Agent": options.userAgent, Accept: accept },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (response.status === 429) {
      // Pause the whole host: Retry-After if given, else 60 s doubling.
      const strike = (strikes.get(host) ?? 0) + 1;
      strikes.set(host, strike);
      const asked = Number(response.headers.get("retry-after")) * 1000;
      const pause = Math.min(MAX_PAUSE_MS, asked > 0 ? asked : 60_000 * 2 ** (strike - 1));
      pausedUntil.set(host, now() + pause);
      throw new HttpError(429, url);
    }
    if (!response.ok) throw new HttpError(response.status, url);
    strikes.delete(host);

    if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error(`Response from ${host} is too large`);
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new Error(`Response from ${host} is too large`);
    return text;
  }

  return {
    text: (url) => request(url, "text/html,application/xhtml+xml"),
    json: async (url) => JSON.parse(await request(url, "application/json")) as unknown,
  };
}
