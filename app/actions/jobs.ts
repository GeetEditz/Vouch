"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { trackServer } from "@/lib/analytics/server";
import { verifyJob } from "@/lib/jobs/verify-job";
import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import type { Liveness } from "@/supabase/functions/_shared/jobs/verify";

export type CheckResult = { ok: true; status: Liveness } | Extract<ActionResult, { ok: false }>;

/** Asks the job's own source whether it is still open, and records the answer. */
export async function checkJobLive(jobId: string): Promise<CheckResult> {
  const id = z.uuid().safeParse(jobId);
  if (!id.success) return { ok: false, error: "That job isn’t available." };
  const auth = await authorise("verify");
  if (!auth.ok) return auth;

  const status = await verifyJob(id.data);
  if (status === null) return { ok: false, error: "That job isn’t available." };
  trackServer(auth.user.id, "job_refreshed", { still_live: status === "unknown" ? null : status === "live" });
  if (status !== "unknown") revalidatePath("/", "layout");
  return { ok: true, status };
}
