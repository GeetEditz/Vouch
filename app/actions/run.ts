"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import { verifyJob } from "@/lib/jobs/verify-job";
import { logError } from "@/lib/log";
import { authorise } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { providersFrom } from "@/supabase/functions/_shared/providers";
import { processRun } from "@/supabase/functions/_shared/runs/process";
import { supabaseRunStore } from "@/supabase/functions/_shared/runs/supabase-store";

export type StartResult =
  | { ok: true; status: "started" }
  | { ok: true; status: "closed" | "unknown" }
  | { ok: false; error: string };

const REFUSALS: Record<string, string> = {
  run_limit_reached: "You have no runs left today.",
  company_blocked: "You’ve blocked this company.",
  job_closed: "This job just closed.",
  job_not_found: "That job isn’t available.",
  autopilot_paused: "Autopilot is paused.",
  "23505": "You’ve already run this job.",
};

const input = z.object({ jobId: z.uuid(), runAnyway: z.boolean() });

/** Starts one run. Nothing is counted unless the run can actually go ahead. */
export async function startRun(jobId: string, runAnyway = false): Promise<StartResult> {
  const parsed = input.safeParse({ jobId, runAnyway });
  if (!parsed.success) return { ok: false, error: REFUSALS.job_not_found! };
  const auth = await authorise("verify");
  if (!auth.ok) return auth;
  const { user } = auth;

  const providers = providersFrom((name) => process.env[name]);
  if (!providers) return { ok: false, error: "Finding people isn’t set up yet, so no run was used." };

  const liveness = await verifyJob(parsed.data.jobId);
  if (liveness === null) return { ok: false, error: REFUSALS.job_not_found! };
  if (liveness === "closed") {
    revalidatePath("/", "layout");
    return { ok: true, status: "closed" };
  }
  if (liveness === "unknown" && !parsed.data.runAnyway) return { ok: true, status: "unknown" };

  const admin = createAdminClient();
  const created = await admin.rpc("create_run", { uid: user.id, jid: parsed.data.jobId });
  if (created.error) {
    const key = created.error.code === "23505" ? "23505" : created.error.message;
    if (!REFUSALS[key]) logError("create_run", { code: created.error.code });
    return { ok: false, error: REFUSALS[key] ?? "Couldn’t start the run. Try again." };
  }
  const runId = created.data;

  // Finish after the response; the worker picks it up if this process is cut short.
  after(async () => {
    const claimed = await admin.rpc("claim_run", { only_run: runId });
    if (claimed.error || !claimed.data?.length) return;
    try {
      await processRun(runId, supabaseRunStore(admin), providers);
    } catch (error) {
      logError("process_run", { runId, reason: error instanceof Error ? error.message : "unknown" });
    }
  });

  revalidatePath("/", "layout");
  return { ok: true, status: "started" };
}
