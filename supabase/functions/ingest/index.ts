// Ingests the boards of one provider. Invoked by pg_cron; safe to call again.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { createHttp } from "../_shared/ingest/http.ts";
import { runIngest, type BoardRow, type IngestStore } from "../_shared/ingest/run.ts";
import { SOURCES } from "../_shared/sources/index.ts";
import type { Provider } from "../_shared/sources/types.ts";

const BATCH = 25;
/** Stop starting new boards well before the platform's time limit. */
const BUDGET_MS = 100_000;
/** A board tried within this window is finished for tonight. */
const REVISIT_HOURS = 12;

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

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const check = <T>(result: { data: T; error: { message: string } | null }) => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };

  const now = new Date();
  const stale = new Date(now.getTime() - REVISIT_HOURS * 3_600_000).toISOString();
  const boards = check(
    await db
      .from("boards")
      .select("id, board, region, company_name, status")
      .eq("provider", provider)
      .in("status", ["pending", "active"])
      .or(`last_attempt_at.is.null,last_attempt_at.lt.${stale}`)
      .order("last_attempt_at", { ascending: true, nullsFirst: true })
      .limit(BATCH * 2),
  ) ?? [];
  const health = check(await db.from("board_health").select("board, consecutive_failures, cooldown_until").eq("provider", provider)) ?? [];
  const byBoard = new Map(health.map((h: any) => [h.board, h]));

  const rows: BoardRow[] = boards
    .filter((b: any) => !(Date.parse((byBoard.get(b.board) as any)?.cooldown_until ?? "") > now.getTime()))
    .slice(0, BATCH)
    .map((b: any) => ({
      id: b.id,
      board: b.board,
      region: b.region,
      companyName: b.company_name,
      failures: (byBoard.get(b.board) as any)?.consecutive_failures ?? 0,
    }));
  if (!rows.length) return Response.json({ provider, boards: 0 });

  const startedAt = Date.now();
  const store: IngestStore = {
    async knownIds(boardId) {
      const ids = new Set<string>();
      // Page through: a large board exceeds the API's row limit.
      for (let from = 0; ; from += 1000) {
        const page = check(await db.from("jobs").select("external_id").eq("board_id", boardId).order("id").range(from, from + 999)) ?? [];
        for (const row of page as any[]) ids.add(row.external_id);
        if (page.length < 1000) return ids;
      }
    },
    async save(boardId, jobs, seen) {
      const result = check(await db.rpc("ingest_save", { target_board: boardId, jobs, seen }));
      return (result as any)?.[0] ?? { added: 0, updated: 0 };
    },
    async closeMissing(boardId, graceDays) {
      return (check(await db.rpc("ingest_close_missing", { target_board: boardId, grace_days: graceDays })) as number) ?? 0;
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
  };

  const run = check(await db.from("ingest_runs").insert({ provider }).select("id").single()) as { id: string };
  const appUrl = Deno.env.get("APP_URL") ?? "https://example.com";
  const http = createHttp({ userAgent: `VouchBot/1.0 (+${appUrl}/bot)` });
  const { totals } = await runIngest(source, rows, store, http, {
    deadline: () => Date.now() - startedAt > BUDGET_MS,
  });

  const open = await db.from("jobs").select("id", { count: "exact", head: true }).eq("source", provider).is("closed_at", null);
  check(
    await db.from("ingest_runs").update({
      finished_at: new Date().toISOString(),
      boards_ok: totals.ok,
      boards_failed: totals.failed,
      jobs_new: totals.added,
      jobs_updated: totals.updated,
      jobs_closed: totals.closed,
      open_jobs: open.count ?? 0,
    }).eq("id", run.id),
  );
  log("done", { provider, ...totals });
  return Response.json({ provider, ...totals });
});
