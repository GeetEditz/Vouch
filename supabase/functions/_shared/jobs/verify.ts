/**
 * Is this job still open? Asked before any action. "unknown" means we couldn't
 * tell (timeout, server error, blocked); it is never treated as open by default.
 */
import { findJobPostings, toJobPosting } from "../../../../lib/rules/jsonld.ts";
import { htmlToText } from "../../../../lib/rules/html.ts";
import { HttpError } from "../ingest/http.ts";
import { greenhouseUrl, leverUrl } from "../sources/ats.ts";
import { SOURCES } from "../sources/index.ts";
import { obj, str } from "../sources/read.ts";
import type { Board, Http, Provider } from "../sources/types.ts";

export type Liveness = "live" | "closed" | "unknown";

export type VerifiableJob = {
  id: string;
  source: string;
  externalId: string;
  url: string | null;
  /** The board it was crawled from; null for pasted links. */
  board: Board | null;
  expiresAt: string | null;
  isDemo: boolean;
};

export type PageCheck = { kind: "ok"; html: string; url: string } | { kind: "gone" } | { kind: "unknown" };

export type VerifyDeps = {
  http: Http;
  page(url: string): Promise<PageCheck>;
  now?: () => number;
  timeoutMs?: number;
};

export const VERIFY_TIMEOUT_MS = 8_000;

const CLOSED_TEXT =
  /\b(no longer accepting applications|(this )?(job|position|role|opening|posting) (is |has been )?(now )?(closed|filled|expired|no longer (available|open|active))|this job (has expired|is no longer available))\b/i;

const gone = (error: unknown) => error instanceof HttpError && (error.status === 404 || error.status === 410);

async function byPage(url: string, deps: VerifyDeps, now: number): Promise<Liveness> {
  const page = await deps.page(url);
  if (page.kind !== "ok") return page.kind === "gone" ? "closed" : "unknown";
  const node = findJobPostings(page.html)[0];
  const expires = node ? toJobPosting(node, page.url).expiresAt : null;
  if (expires && Date.parse(expires) <= now) return "closed";
  return CLOSED_TEXT.test(htmlToText(page.html)) ? "closed" : "live";
}

async function check(job: VerifiableJob, deps: VerifyDeps, now: number): Promise<Liveness> {
  const { board, source, externalId } = job;

  // One request answers for these two.
  if (board && (source === "greenhouse" || source === "lever")) {
    const url = source === "greenhouse" ? greenhouseUrl(board.board, externalId) : leverUrl(board, externalId);
    try {
      return str(obj(await deps.http.json(url)).id) === externalId ? "live" : "unknown";
    } catch (error) {
      return gone(error) ? "closed" : "unknown";
    }
  }

  // No single-job endpoint: read the list again.
  if (board && (source === "ashby" || source === "recruitee" || source === "keka" || source === "zoho")) {
    let partial = false;
    const jobs = await SOURCES[source as Provider]!.fetch(board, {
      http: deps.http,
      isKnown: () => true,
      takeDetail: () => false,
      markPartial: () => void (partial = true),
    });
    if (jobs.some((found) => found.externalId === externalId)) return "live";
    return partial ? "unknown" : "closed";
  }

  return job.url ? byPage(job.url, deps, now) : "unknown";
}

export async function verifyJobLive(job: VerifiableJob, deps: VerifyDeps): Promise<Liveness> {
  const now = deps.now?.() ?? Date.now();
  if (job.expiresAt && Date.parse(job.expiresAt) <= now) return "closed";
  // Fictional sample jobs have nothing to ask.
  if (job.isDemo) return "live";

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<Liveness>((resolve) => {
      timer = setTimeout(() => resolve("unknown"), deps.timeoutMs ?? VERIFY_TIMEOUT_MS);
    });
    return await Promise.race([check(job, deps, now), timeout]);
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}
