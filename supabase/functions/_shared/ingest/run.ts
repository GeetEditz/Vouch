/**
 * Ingests boards of one provider. Storage is injected, so this logic is tested
 * without a database. Idempotent: running it again only refreshes what it finds.
 */
import { isRelevantLocation, isTechRole, normaliseJob, type NormalisedJob } from "../sources/normalise.ts";
import type { Board, Http, Source } from "../sources/types.ts";

export type BoardRow = Board & { id: string; failures: number };

export type IngestStore = {
  knownIds(boardId: string): Promise<Set<string>>;
  /** Upserts and returns how many were new and how many changed. */
  save(boardId: string, jobs: NormalisedJob[], seenIds: string[]): Promise<{ added: number; updated: number }>;
  /** Soft-closes jobs not seen within the grace period. */
  closeMissing(boardId: string, graceDays: number): Promise<number>;
  succeed(board: BoardRow, count: number): Promise<void>;
  fail(board: BoardRow, error: string, cooldownHours: number): Promise<void>;
};

export type RunTotals = { ok: number; failed: number; added: number; updated: number; closed: number };

const COOLDOWN_HOURS = [1, 6, 24, 72];
const GRACE_DAYS = { full: 2, partial: 14 };

export const cooldownHours = (failuresBefore: number) => COOLDOWN_HOURS[Math.min(failuresBefore, COOLDOWN_HOURS.length - 1)]!;

export async function ingestBoard(source: Source, board: BoardRow, store: IngestStore, http: Http, budget: { left: number }) {
  const known = await store.knownIds(board.id);
  const raw = await source.fetch(board, {
    http,
    isKnown: (id) => known.has(id),
    takeDetail: () => budget.left > 0 && budget.left-- > 0,
  });

  // Known jobs listed without details still count as seen.
  const seen = raw.map((job) => job.externalId);
  const jobs = raw
    .filter((job) => job.title && job.company)
    .map(normaliseJob)
    .filter((job) => isRelevantLocation(job.locations, job.remote) && isTechRole(job.title, job.skills));

  const saved = await store.save(board.id, jobs, seen);
  const stored = jobs.length + seen.filter((id) => known.has(id)).length;

  // A board that listed jobs we could have kept but stored none is broken, not empty.
  if (raw.some((job) => job.title) && !raw.some((job) => job.title && job.company && job.url)) {
    throw new Error(`listed ${raw.length} jobs but none were usable`);
  }
  const closed = await store.closeMissing(board.id, source.fullListing ? GRACE_DAYS.full : GRACE_DAYS.partial);
  return { ...saved, closed, count: stored };
}

export async function runIngest(
  source: Source,
  boards: BoardRow[],
  store: IngestStore,
  http: Http,
  options: { detailBudget?: number; deadline?: () => boolean } = {},
): Promise<{ totals: RunTotals; done: string[] }> {
  const totals: RunTotals = { ok: 0, failed: 0, added: 0, updated: 0, closed: 0 };
  const budget = { left: options.detailBudget ?? 300 };
  const done: string[] = [];

  for (const board of boards) {
    if (options.deadline?.()) break;
    try {
      const result = await ingestBoard(source, board, store, http, budget);
      totals.ok++;
      totals.added += result.added;
      totals.updated += result.updated;
      totals.closed += result.closed;
      await store.succeed(board, result.count);
    } catch (error) {
      // One failing board never aborts the run.
      totals.failed++;
      await store.fail(board, error instanceof Error ? error.message.slice(0, 300) : "unknown error", cooldownHours(board.failures));
    }
    done.push(board.id);
  }
  return { totals, done };
}
