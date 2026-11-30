// Ingests one provider's boards in small batches. Each call handles one batch and
// starts the next, with its place kept in ingest_runs. pg_cron starts a run.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { createHttp } from "../_shared/ingest/http.ts";
import { runIngest, type BoardRow, type IngestStore } from "../_shared/ingest/run.ts";
import { checkJob } from "../_shared/jobs/live.ts";
import { pageViaHttp } from "../_shared/jobs/page.ts";
import { verifyJobLive } from "../_shared/jobs/verify.ts";
import { SOURCES } from "../_shared/sources/index.ts";
import type { Provider } from "../_shared/sources/types.ts";

const BATCH = 5;
/** Stop starting new boards well before the platform's time limit. */
const BUDGET_MS = 60_000;
/** Detail requests: per call, and across the whole run. */
const DETAILS_PER_CALL = 40;
const DETAILS_PER_RUN = 300;
/** A run older than this is closed off rather than continued. */
const MAX_RUN_MS = 3 * 3_600_000;
const RECHECKS_PER_RUN = 20;

const log = (event: string, details: Record<string, unknown>) =>
  console.log(JSON.stringify({ fn: "ingest", event, ...details }));

Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const provider = String(body?.provider ?? "") as Provider;
  const source = SOURCES[provider];
  if (!source) return Response.json({ error: "unknown provider" }, { status: 400 });

  const url = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const check = (result: { data: any; error: { message: string } | null }): any => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };

  // Find the run to continue, or start one unless another is already moving.
  let run: any;
  if (body?.runId) {
    run = check(await db.from("ingest_runs").select("*").eq("id", String(body.runId)).eq("provider", provider).maybeSingle());
    if (!run || run.finished_at) return Response.json({ provider, finished: true });
  } else {
    const recent = new Date(Date.now() - 5 * 60_000).toISOString();
    const active = check(await db.from("ingest_runs").select("id").eq("provider", provider).is("finished_at", null).gt("updated_at", recent).limit(1));
    if (active?.length) return Response.json({ provider, busy: true });
    run = check(await db.from("ingest_runs").insert({ provider }).select("*").single());
  }
  // Claim it, so a restart can't run the same batch alongside this one.
  check(await db.from("ingest_runs").update({ updated_at: new Date().toISOString() }).eq("id", run.id));

  const cursor: { after: string | null; offset: number } = run.cursor ? JSON.parse(run.cursor) : { after: null, offset: 0 };
  const pending = () => {
    const query = db.from("boards").select("id, board, region, company_name").eq("provider", provider).in("status", ["pending", "active"]).eq("is_demo", false);
    return cursor.after ? query.gt("id", cursor.after) : query;
  };
  const batch: any[] = check(await pending().order("id").limit(BATCH)) ?? [];
  const health: any[] = check(await db.from("board_health").select("board, consecutive_failures, cooldown_until").eq("provider", provider)) ?? [];
  const byBoard = new Map(health.map((h) => [h.board, h]));
  const rows: BoardRow[] = batch
    .filter((b) => !(Date.parse(byBoard.get(b.board)?.cooldown_until ?? "") > Date.now()))
    .map((b) => ({ id: b.id, board: b.board, region: b.region, companyName: b.company_name, failures: byBoard.get(b.board)?.consecutive_failures ?? 0 }));

  const store: IngestStore = {
    async knownIds(boardId) {
      const ids = new Set<string>();
      // Page through: a large board exceeds the API's row limit.
      for (let from = 0; ; from += 1000) {
        const page: any[] = check(await db.from("jobs").select("external_id").eq("board_id", boardId).not("description", "is", null).order("id").range(from, from + 999)) ?? [];
        for (const row of page) ids.add(row.external_id);
        if (page.length < 1000) return ids;
      }
    },
    async save(boardId, jobs, seen) {
      const result = check(await db.rpc("ingest_save", { target_board: boardId, jobs, seen }));
      return result?.[0] ?? { added: 0, updated: 0 };
    },
    async closeMissing(boardId, seen) {
      return check(await db.rpc("ingest_close_missing", { target_board: boardId, seen })) ?? 0;
    },
    async closeStale(boardId, days) {
      return check(await db.rpc("ingest_close_stale", { target_board: boardId, days })) ?? 0;
    },
    async discover(boards) {
      if (boards.length) check(await db.rpc("discover_boards", { candidates: boards }));
    },
    async recordMisses(category, terms) {
      if (terms.length) check(await db.rpc("record_misses", { from_engine: "job_ingest", in_category: category, terms }));
    },
    async succeed(board, count) {
      const at = new Date().toISOString();
      check(await db.from("board_health").upsert({ provider, board: board.board, consecutive_failures: 0, cooldown_until: null, last_error: null, last_success_at: at, last_count: count }));
      check(await db.from("boards").update({ status: "active", last_attempt_at: at }).eq("id", board.id));
    },
    async fail(board, error, cooldownHours) {
      const failures = board.failures + 1;
      log("board_failed", { provider, board: board.board, failures, error });
      check(await db.from("board_health").upsert({ provider, board: board.board, consecutive_failures: failures, cooldown_until: new Date(Date.now() + cooldownHours * 3_600_000).toISOString(), last_error: error }));
      check(await db.from("boards").update({ last_attempt_at: new Date().toISOString() }).eq("id", board.id));
    },
    async pause(board, hours) {
      const until = new Date(Date.now() + hours * 3_600_000).toISOString();
      // An aggregator's boards share one site, so all of them wait.
      const names = source.kind === "aggregator"
        ? (check(await db.from("boards").select("board").eq("provider", provider)) as any[]).map((row) => row.board)
        : [board.board];
      check(await db.from("board_health").upsert(names.map((name) => ({ provider, board: name, cooldown_until: until }))));
    },
  };

  const startedAt = Date.now();
  const appUrl = Deno.env.get("APP_URL") ?? "https://example.com";
  const userAgent = `VouchBot/1.0 (+${appUrl}/bot)`;
  const http = createHttp({ userAgent });
  const result = await runIngest(source, rows, store, http, {
    detailBudget: Math.max(0, Math.min(DETAILS_PER_CALL, DETAILS_PER_RUN - run.detail_used)),
    offset: cursor.offset,
    deadline: () => Date.now() - startedAt > BUDGET_MS,
  });

  // The batch is finished unless a deadline or a long listing stopped it early.
  const finishedBatch = result.done.length === rows.length;
  const after = finishedBatch ? (batch.at(-1)?.id ?? cursor.after) : (result.done.at(-1) ?? cursor.after);
  cursor.after = after;
  cursor.offset = result.offset;

  const { totals } = result;
  const progress = {
    cursor: JSON.stringify(cursor),
    updated_at: new Date().toISOString(),
    detail_used: run.detail_used + result.detailsUsed,
    boards_ok: run.boards_ok + totals.ok,
    boards_failed: run.boards_failed + totals.failed,
    jobs_new: run.jobs_new + totals.added,
    jobs_updated: run.jobs_updated + totals.updated,
    jobs_closed: run.jobs_closed + totals.closed,
  };
  check(await db.from("ingest_runs").update(progress).eq("id", run.id));

  const remaining = check(await pending().limit(1)) ?? [];
  const more = !result.throttled && remaining.length > 0 && Date.now() - Date.parse(run.started_at) < MAX_RUN_MS;
  if (more) {
    const next = fetch(`${url}/functions/v1/ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-cron-secret": secret },
      body: JSON.stringify({ provider, runId: run.id }),
    }).then((response) => response.body?.cancel(), (error) => log("chain_failed", { provider, error: String(error) }));
    // Keeps this worker alive until the next call is accepted, without waiting for it here.
    (globalThis as any).EdgeRuntime?.waitUntil(next);
    return Response.json({ provider, runId: run.id, more: true, ...totals });
  }

  let rechecked = 0;
  if (source.kind === "aggregator") {
    // Listings can lag: look at the job pages we haven't seen for a day.
    const dayAgo = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const stale: any[] = check(
      await db.from("jobs").select("id, external_id, url, expires_at").eq("source", provider).is("closed_at", null).eq("is_demo", false).lt("last_seen_at", dayAgo).order("last_seen_at").limit(RECHECKS_PER_RUN),
    ) ?? [];
    const page = pageViaHttp(http);
    const live = {
      markLive: async (jobId: string) => void check(await db.rpc("mark_job_live", { jid: jobId })),
      markClosed: async (jobId: string) => void check(await db.rpc("mark_job_closed", { jid: jobId })),
    };
    for (const job of stale) {
      if (Date.now() - startedAt > BUDGET_MS + 30_000) break;
      await checkJob(
        { id: job.id, source: provider, externalId: job.external_id, url: job.url, board: null, expiresAt: job.expires_at, isDemo: false },
        (target) => verifyJobLive(target, { http, page }),
        live,
      );
      rechecked++;
    }
  }

  const open = await db.from("jobs").select("id", { count: "exact", head: true }).eq("source", provider).is("closed_at", null).eq("is_demo", false);
  check(await db.from("ingest_runs").update({ finished_at: new Date().toISOString(), open_jobs: open.count ?? 0 }).eq("id", run.id));
  log("done", { provider, runId: run.id, rechecked, boards_ok: progress.boards_ok, boards_failed: progress.boards_failed });
  return Response.json({ provider, runId: run.id, more: false, ...totals });
});
