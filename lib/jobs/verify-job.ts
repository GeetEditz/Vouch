import "server-only";

import { publicEnv } from "@/lib/env";
import { defaultDeps, fetchPage } from "@/lib/jobs/fetch-page";
import { logError } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createHttp } from "@/supabase/functions/_shared/ingest/http";
import { checkJob } from "@/supabase/functions/_shared/jobs/live";
import { VERIFY_TIMEOUT_MS, verifyJobLive, type Liveness, type PageCheck } from "@/supabase/functions/_shared/jobs/verify";

/**
 * Live check for one job the signed-in user can see. Returns null if they can't.
 * Phase 4 calls this before a run is created, so a closed job costs nothing.
 */
export async function verifyJob(jobId: string): Promise<Liveness | null> {
  // Read as the user first: row level security decides what they may check.
  const visible = await (await createClient()).from("jobs").select("id").eq("id", jobId).maybeSingle();
  if (!visible.data) return null;

  const admin = createAdminClient();
  const { data: job } = await admin
    .from("jobs")
    .select("id, source, external_id, url, expires_at, is_demo, boards(board, region, company_name)")
    .eq("id", jobId)
    .single();
  if (!job) return null;

  const deps = defaultDeps(publicEnv.appUrl);
  const page = async (url: string): Promise<PageCheck> => {
    const result = await fetchPage(url, deps);
    if (result.status === "ok") return { kind: "ok", html: result.html, url: result.url };
    return { kind: "gone" in result && result.gone ? "gone" : "unknown" };
  };
  const http = createHttp({ userAgent: deps.userAgent, timeoutMs: VERIFY_TIMEOUT_MS });

  const record = async (fn: "mark_job_live" | "mark_job_closed", id: string) => {
    const { error } = await admin.rpc(fn, { jid: id });
    if (error) logError("record_liveness", { jobId: id, code: error.code });
  };

  return checkJob(
    {
      id: job.id,
      source: job.source,
      externalId: job.external_id,
      url: job.url,
      board: job.boards ? { board: job.boards.board, region: job.boards.region, companyName: job.boards.company_name } : null,
      expiresAt: job.expires_at,
      isDemo: job.is_demo,
    },
    (target) => verifyJobLive(target, { http, page }),
    { markLive: (id) => record("mark_job_live", id), markClosed: (id) => record("mark_job_closed", id) },
  );
}
