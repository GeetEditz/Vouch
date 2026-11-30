// Every half hour: plans the day's runs for users for whom it is now morning.
// Runs it creates are picked up by process-run. Nothing here sends mail.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { workerTracker } from "../_shared/analytics.ts";
import { PLANS, type PlanId } from "../../../lib/plans.ts";
import { COOLING_DAYS, eligible, isPlanningTime, planFor, type AutopilotUser, type PlanStore } from "../_shared/autopilot/plan.ts";
import { createHttp } from "../_shared/ingest/http.ts";
import { pageViaHttp } from "../_shared/jobs/page.ts";
import { verifyJobLive } from "../_shared/jobs/verify.ts";

const BUDGET_MS = 90_000;

Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const track = workerTracker((name) => Deno.env.get(name));
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const check = (result: { data: any; error: { message: string } | null }): any => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };
  const appUrl = Deno.env.get("APP_URL") ?? "https://example.com";
  const http = createHttp({ userAgent: `VouchBot/1.0 (+${appUrl}/bot)`, timeoutMs: 8_000 });
  const page = pageViaHttp(http);
  const now = new Date();

  const store: PlanStore = {
    async candidates(userId, minScore, limit) {
      const rows = check(await db.from("job_feed").select("job_id, company_id, score, already_run, blocked, is_duplicate").eq("user_id", userId).gte("score", minScore).order("score", { ascending: false }).limit(limit)) ?? [];
      return rows.map((r: any) => ({ jobId: r.job_id, companyId: r.company_id, score: r.score, alreadyRun: r.already_run, blocked: r.blocked, duplicate: r.is_duplicate }));
    },
    async recentCompanies(userId) {
      const since = new Date(now.getTime() - COOLING_DAYS * 86_400_000).toISOString();
      const rows = check(await db.from("runs").select("jobs(company_id)").eq("user_id", userId).neq("status", "failed").gte("created_at", since).limit(1000)) ?? [];
      return new Set(rows.map((r: any) => r.jobs?.company_id).filter(Boolean));
    },
    async verifiable(jobIds) {
      const rows = check(await db.from("jobs").select("id, source, external_id, url, expires_at, is_demo, boards(board, region, company_name)").in("id", jobIds)) ?? [];
      return rows.map((j: any) => ({
        id: j.id,
        source: j.source,
        externalId: j.external_id,
        url: j.url,
        board: j.boards ? { board: j.boards.board, region: j.boards.region, companyName: j.boards.company_name } : null,
        expiresAt: j.expires_at,
        isDemo: j.is_demo,
      }));
    },
    async createRun(userId, jobId) {
      const { error } = await db.rpc("create_run", { uid: userId, jid: jobId, run_by: "auto" });
      if (!error) track(userId, "run_started", { trigger: "auto", match_score: null, source: "autopilot" });
      return !error;
    },
    async markLive(jobId) {
      check(await db.rpc("mark_job_live", { jid: jobId }));
    },
    async markClosed(jobId) {
      check(await db.rpc("mark_job_closed", { jid: jobId }));
    },
  };

  const startedAt = Date.now();
  const connected = check(await db.from("connected_accounts").select("user_id").eq("provider", "google").eq("status", "active").limit(1000)) ?? [];
  const ids = connected.map((c: any) => c.user_id);
  let planned = 0;
  let created = 0;

  for (let from = 0; from < ids.length && Date.now() - startedAt < BUDGET_MS; from += 50) {
    const batch = ids.slice(from, from + 50);
    const profiles = check(await db.from("profiles").select("id, timezone, plan, plan_expires_at, autopilot_paused").in("id", batch).eq("onboarded", true)) ?? [];
    const settings = check(await db.from("settings").select("user_id, autopilot").in("user_id", batch)) ?? [];

    for (const profile of profiles) {
      if (!isPlanningTime(now, profile.timezone) || Date.now() - startedAt >= BUDGET_MS) continue;
      const autopilot = settings.find((s: any) => s.user_id === profile.id)?.autopilot ?? {};
      const today = check(await db.rpc("user_today", { uid: profile.id }));
      const used = check(await db.from("usage_daily").select("runs_used").eq("user_id", profile.id).eq("day", today).maybeSingle())?.runs_used ?? 0;
      const expired = profile.plan_expires_at && Date.parse(profile.plan_expires_at) <= now.getTime();
      const planLimit = expired ? 0 : (PLANS[profile.plan as PlanId]?.runsPerDay ?? 0);
      const own = typeof autopilot.maxRunsPerDay === "number" ? autopilot.maxRunsPerDay : planLimit;
      const user: AutopilotUser = {
        userId: profile.id,
        timezone: profile.timezone,
        mode: autopilot.mode === "manual" ? "manual" : "autopilot",
        minScore: typeof autopilot.minScore === "number" ? autopilot.minScore : 70,
        runsLeft: Math.max(0, Math.min(planLimit, own) - used),
        paused: profile.autopilot_paused,
        gmailConnected: true,
      };
      if (!eligible(user)) continue;
      try {
        created += await planFor(user, store, (job) => verifyJobLive(job, { http, page }));
        planned++;
      } catch (cause) {
        console.log(JSON.stringify({ fn: "autopilot-plan", user: profile.id, error: cause instanceof Error ? cause.message : "unknown" }));
      }
    }
  }

  console.log(JSON.stringify({ fn: "autopilot-plan", event: "done", planned, created }));
  return Response.json({ planned, created });
});
