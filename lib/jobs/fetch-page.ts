/**
 * Fetches a page a user pasted (cases U1–U8, P1–P10). Server only. Every hop is
 * checked again, robots.txt is respected and blocks are never retried.
 */
import { lookup } from "node:dns/promises";

import { assertPublicUrl, isPrivateAddress } from "../rules/url-safety.ts";
import { isAllowed } from "./robots.ts";

export type PageResult =
  | { status: "ok"; html: string; url: string }
  | { status: "rejected" | "needs_input"; reason: string; gone?: boolean };

export type FetchDeps = {
  fetch: typeof fetch;
  resolve(host: string): Promise<string[]>;
  userAgent: string;
  sleep?: (ms: number) => Promise<void>;
};

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const RETRY_AFTER_MS = 1_000;

const NOT_FETCHED = "We couldn’t read that page. Fill in the details below.";

export const defaultDeps = (appUrl: string): FetchDeps => ({
  fetch,
  resolve: async (host) => (await lookup(host, { all: true })).map((entry) => entry.address),
  userAgent: `VouchBot/1.0 (+${appUrl}/bot)`,
});

class Stop extends Error {
  constructor(readonly result: Extract<PageResult, { reason: string }>) {
    super(result.reason);
  }
}
const stop = (reason: string, status: "rejected" | "needs_input" = "needs_input"): never => {
  throw new Stop({ status, reason });
};

async function checkAddress(url: URL, deps: FetchDeps) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = await deps.resolve(host).catch(() => stop("We couldn’t find that website."));
  if (!addresses.length || addresses.some(isPrivateAddress)) stop("That link isn’t a public web page.", "rejected");
}

/** One request with redirects followed by hand, so each target can be checked. */
async function follow(start: URL, deps: FetchDeps, signal: AbortSignal, before?: (url: URL) => Promise<void>) {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await checkAddress(url, deps);
    await before?.(url);
    const response = await deps.fetch(url.toString(), {
      redirect: "manual",
      signal,
      headers: { "User-Agent": deps.userAgent, Accept: "text/html,application/xhtml+xml" },
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return { response, url };

    const next = assertPublicUrl(new URL(location, url).toString());
    if (!next.ok) stop(next.reason, "rejected");
    else url = next.url;
  }
  return stop("That link redirects too many times.");
}

async function readLimited(response: Response): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value.subarray(0, MAX_BYTES - size));
    size += value.length;
  }
  await reader.cancel().catch(() => undefined);
  const bytes = new Uint8Array(Math.min(size, MAX_BYTES));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

function decode(bytes: Uint8Array, contentType: string): string {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

export async function fetchPage(raw: string, deps: FetchDeps): Promise<PageResult> {
  const checked = assertPublicUrl(raw);
  if (!checked.ok) return { status: "rejected", reason: checked.reason };
  if (/(^|\.)linkedin\.com$/i.test(checked.url.hostname)) {
    return { status: "needs_input", reason: "We don’t read LinkedIn pages. Copy the details into the form." };
  }

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const robots = new Map<string, string>();
  const respectRobots = async (url: URL) => {
    if (!robots.has(url.origin)) {
      const { response } = await follow(new URL("/robots.txt", url.origin), deps, signal);
      // No robots file allows everything; a server error means we can't know.
      if (response.status >= 500) stop(NOT_FETCHED);
      robots.set(url.origin, response.ok ? decode(await readLimited(response), "") : "");
    }
    if (!isAllowed(robots.get(url.origin)!, url.pathname + url.search)) {
      stop("That site asks bots not to read this page. Fill in the details below.");
    }
  };

  try {
    let { response, url } = await follow(checked.url, deps, signal, respectRobots);
    // 999 is how some sites say "go away", so only real server errors are retried.
    if (response.status >= 500 && response.status < 600) {
      await (deps.sleep ?? ((ms) => new Promise<void>((done) => setTimeout(done, ms))))(RETRY_AFTER_MS);
      ({ response, url } = await follow(checked.url, deps, signal, respectRobots));
    }
    if (response.status === 404 || response.status === 410) throw new Stop({ status: "needs_input", reason: "This posting seems to be gone.", gone: true });
    if (!response.ok) stop(NOT_FETCHED);
    const type = response.headers.get("content-type") ?? "";
    if (type && !/html|xhtml/i.test(type)) stop("That link isn’t a web page. Fill in the details below.");
    return { status: "ok", html: decode(await readLimited(response), type), url: url.toString() };
  } catch (error) {
    if (error instanceof Stop) return error.result;
    return { status: "needs_input", reason: NOT_FETCHED };
  }
}
