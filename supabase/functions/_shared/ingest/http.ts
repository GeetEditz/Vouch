/**
 * Polite HTTP: an honest User-Agent, a per-host rate limit, host-wide backoff on 429,
 * timeouts and size limits. No retries against refusals.
 */
import { isAllowed } from "../../../../lib/jobs/robots.ts";
import type { Http } from "../sources/types.ts";

export class HttpError extends Error {
  readonly status: number;
  /** What the site asked for in Retry-After, if it did. */
  readonly retryAfterSeconds: number | null;

  // No parameter properties: scripts run this file with Node type stripping.
  constructor(status: number, url: string, retryAfterSeconds: number | null = null) {
    super(`HTTP ${status} from ${new URL(url).host}`);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 8 * 1024 * 1024;
/** Requests per second; everything else uses the default. */
const HOST_RATE: Record<string, number> = { "www.instahyre.com": 0.5 };
const DEFAULT_RATE = 2;
const MAX_PAUSE_MS = 10 * 60_000;

/** The site asks bots not to read this page. */
export class DisallowedError extends Error {}

/** Retry-After is either seconds or a date. */
function retryAfter(header: string | null, now: number): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds > 0 ? Math.ceil(seconds) : null;
  const date = Date.parse(header);
  return Number.isNaN(date) || date <= now ? null : Math.ceil((date - now) / 1000);
}

export type HttpOptions = {
  userAgent: string;
  timeoutMs?: number;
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
  const robots = new Map<string, string>();

  async function request(url: string, accept: string): Promise<string> {
    const host = new URL(url).host;
    const interval = 1000 / (HOST_RATE[host] ?? DEFAULT_RATE);
    const startAt = Math.max(now(), nextSlot.get(host) ?? 0, pausedUntil.get(host) ?? 0);
    nextSlot.set(host, startAt + interval);
    if (startAt > now()) await sleep(startAt - now());

    const response = await doFetch(url, {
      headers: { "User-Agent": options.userAgent, Accept: accept },
      signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    });

    if (response.status === 429) {
      // Pause the whole host: Retry-After if given, else 60 s doubling.
      const strike = (strikes.get(host) ?? 0) + 1;
      strikes.set(host, strike);
      const asked = (retryAfter(response.headers.get("retry-after"), now()) ?? 0) * 1000;
      const pause = Math.min(MAX_PAUSE_MS, asked > 0 ? asked : 60_000 * 2 ** (strike - 1));
      pausedUntil.set(host, now() + pause);
      throw new HttpError(429, url, retryAfter(response.headers.get("retry-after"), now()));
    }
    if (!response.ok) throw new HttpError(response.status, url);
    strikes.delete(host);

    if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error(`Response from ${host} is too large`);
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new Error(`Response from ${host} is too large`);
    return text;
  }

  /** HTML pages are only read where robots.txt allows. No file allows everything. */
  async function page(url: string): Promise<string> {
    const target = new URL(url);
    let file = robots.get(target.origin);
    if (file === undefined) {
      file = await request(`${target.origin}/robots.txt`, "text/plain").catch((error: unknown) => {
        if (error instanceof HttpError && error.status === 404) return "";
        throw error;
      });
      robots.set(target.origin, file);
    }
    if (!isAllowed(file, target.pathname + target.search)) throw new DisallowedError(`robots.txt disallows ${target.host}`);
    return request(url, "text/html,application/xhtml+xml");
  }

  return {
    text: page,
    json: async (url) => JSON.parse(await request(url, "application/json")) as unknown,
  };
}
