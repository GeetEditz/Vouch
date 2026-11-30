/**
 * Ingests boards of one provider. Storage is injected, so this logic is tested
 * without a database. Idempotent: running it again only refreshes what it finds.
 */
import { recognise, type Recognised } from "../../../../lib/ats/recognize.ts";
import { unknownLocationTerms, unknownSkillTerms } from "../../../../lib/rules/misses.ts";
import { isRelevantLocation, isTechRole, normaliseJob, type NormalisedJob } from "../sources/normalise.ts";
import type { Board, Http, RawJob, Source } from "../sources/types.ts";
import { HttpError } from "./http.ts";

export type BoardRow = Board & { id: string; failures: number };

export type DiscoveredBoard = Recognised & { company: string };

export type IngestStore = {
  /** External ids whose details are already stored. */
  knownIds(boardId: string): Promise<Set<string>>;
  /** Upserts, marks everything in `seenIds` as seen, and counts new and changed rows. */
  save(boardId: string, jobs: NormalisedJob[], seenIds: string[]): Promise<{ added: number; updated: number }>;
  /** After a complete listing: closes every open job not in it. */
  closeMissing(boardId: string, seenIds: string[]): Promise<number>;
  /** For partial listings: closes jobs unseen for this many days. */
  closeStale(boardId: string, days: number): Promise<number>;
  discover(boards: DiscoveredBoard[]): Promise<void>;
  recordMisses(category: "skill" | "location", terms: string[]): Promise<void>;
  succeed(board: BoardRow, count: number): Promise<void>;
  fail(board: BoardRow, error: string, cooldownHours: number): Promise<void>;
  /** Stay away from this board's site for a while. */
  pause(board: BoardRow, hours: number): Promise<void>;
};

export type RunTotals = { ok: number; failed: number; added: number; updated: number; closed: number };

export const emptyTotals = (): RunTotals => ({ ok: 0, failed: 0, added: 0, updated: 0, closed: 0 });

const COOLDOWN_HOURS = [1, 6, 24, 72];
export const STALE_DAYS = 3;
/** Pages of an aggregator listing read in one worker call (one request a second). */
export const SLICE_PAGES = 20;

export const cooldownHours = (failuresBefore: number) => COOLDOWN_HOURS[Math.min(failuresBefore, COOLDOWN_HOURS.length - 1)]!;

/** Our usual wait, or longer if the site asked for longer. */
const waitHours = (failuresBefore: number, retryAfterSeconds: number | null) =>
  Math.max(cooldownHours(failuresBefore), (retryAfterSeconds ?? 0) / 3600);

function boardsIn(jobs: RawJob[]): DiscoveredBoard[] {
  const found = new Map<string, DiscoveredBoard>();
  for (const job of jobs) {
    for (const url of [job.url, job.applyUrl]) {
      const board = url ? recognise(url) : null;
      if (board) found.set(`${board.provider}:${board.board}:${board.region}`, { ...board, company: job.company });
    }
  }
  return [...found.values()];
}

export type BoardResult = {
  added: number;
  updated: number;
  closed: number;
  count: number;
  nextOffset: number | null;
  /** Set when the site refused partway; the value is what it asked us to wait. */
  throttled: { retryAfterSeconds: number | null } | null;
};

export async function ingestBoard(
  source: Source,
  board: BoardRow,
  store: IngestStore,
  http: Http,
  budget: { left: number },
  offset = 0,
): Promise<BoardResult> {
  const known = await store.knownIds(board.id);
  let partial = false;
  let nextOffset: number | null = null;
  let throttled: BoardResult["throttled"] = null;
  const raw = await source.fetch(board, {
    http,
    isKnown: (id) => known.has(id),
    takeDetail: () => budget.left > 0 && budget.left-- > 0,
    markPartial: () => void (partial = true),
    markThrottled: (retryAfterSeconds) => void (throttled = { retryAfterSeconds }),
    slice: { offset, maxPages: SLICE_PAGES, next: (n) => void (nextOffset = n) },
  });

  // Everything listed counts as seen, including jobs we don't store.
  const seen = raw.map((job) => job.externalId);
  const readable = raw.filter((job) => job.title && job.company);
  const jobs = readable
    .map(normaliseJob)
    .filter((job) => isRelevantLocation(job.locations, job.remote) && isTechRole(job.title, job.skills));

  const saved = await store.save(board.id, jobs, seen);

  // A board that listed jobs but gave nothing usable is broken, not empty.
  if (raw.some((job) => job.title) && !readable.some((job) => job.url)) {
    throw new Error(`listed ${raw.length} jobs but none were usable`);
  }

  // Only reached after a successful crawl, so a failure never closes anything.
  let closed = 0;
  if (source.fullListing) {
    if (!partial) closed = await store.closeMissing(board.id, seen);
  } else if (!partial && nextOffset === null) {
    closed = await store.closeStale(board.id, STALE_DAYS);
  }

  await store.discover(boardsIn(raw));
  await store.recordMisses("skill", unknownSkillTerms(jobs.length ? readable.filter((job) => jobs.some((kept) => kept.externalId === job.externalId)).flatMap((job) => job.tags ?? []) : []));
  await store.recordMisses("location", unknownLocationTerms(jobs.flatMap((job) => job.locations)));

  return { ...saved, closed, count: jobs.length, nextOffset, throttled };
}

export type BatchOptions = {
  detailBudget?: number;
  offset?: number;
  deadline?: () => boolean;
};

export type BatchResult = {
  totals: RunTotals;
  /** Boards finished (successfully or not), in order. */
  done: string[];
  /** Set when a long listing stopped partway through the next board. */
  offset: number;
  detailsUsed: number;
  /** A site asked us to slow down; the run should end here. */
  throttled: boolean;
};

export async function runIngest(
  source: Source,
  boards: BoardRow[],
  store: IngestStore,
  http: Http,
  options: BatchOptions = {},
): Promise<BatchResult> {
  const totals = emptyTotals();
  const allowance = options.detailBudget ?? 60;
  const budget = { left: allowance };
  const done: string[] = [];
  let offset = options.offset ?? 0;
  let throttled = false;

  for (const board of boards) {
    if (options.deadline?.()) break;
    try {
      const result = await ingestBoard(source, board, store, http, budget, offset);
      totals.added += result.added;
      totals.updated += result.updated;
      totals.closed += result.closed;
      if (result.nextOffset !== null) {
        offset = result.nextOffset;
        break;
      }
      totals.ok++;
      await store.succeed(board, result.count);
      if (result.throttled) {
        await store.pause(board, waitHours(0, result.throttled.retryAfterSeconds));
        throttled = true;
      }
    } catch (error) {
      // One failing board never aborts the run.
      totals.failed++;
      const refused = error instanceof HttpError && error.status === 429 ? error : null;
      const hours = waitHours(board.failures, refused?.retryAfterSeconds ?? null);
      await store.fail(board, error instanceof Error ? error.message.slice(0, 300) : "unknown error", hours);
      if (refused) {
        await store.pause(board, hours);
        throttled = true;
      }
    }
    offset = 0;
    done.push(board.id);
    if (throttled) break;
  }
  return { totals, done, offset, throttled, detailsUsed: allowance - budget.left };
}
