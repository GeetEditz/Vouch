/**
 * What to do with the answer. Manual runs, the Autopilot planner and the sender
 * all go through here, so a closed job is handled the same way everywhere.
 */
import type { Liveness, VerifiableJob } from "./verify.ts";

export type LiveStore = {
  markLive(jobId: string): Promise<void>;
  markClosed(jobId: string): Promise<void>;
};

export type Verify = (job: VerifiableJob) => Promise<Liveness>;

/** Verifies and records what was learnt. */
export async function checkJob(job: VerifiableJob, verify: Verify, store: LiveStore): Promise<Liveness> {
  const status = await verify(job);
  if (status === "live") await store.markLive(job.id);
  if (status === "closed") await store.markClosed(job.id);
  return status;
}

/**
 * Autopilot's choice: the best candidates that are confirmed open. Closed and
 * unconfirmed jobs are skipped and the next one takes their place.
 */
export async function pickLiveJobs(
  candidates: VerifiableJob[],
  limit: number,
  verify: Verify,
  store: LiveStore,
): Promise<VerifiableJob[]> {
  const picked: VerifiableJob[] = [];
  for (const job of candidates) {
    if (picked.length >= limit) break;
    if ((await checkJob(job, verify, store)) === "live") picked.push(job);
  }
  return picked;
}

export const REVERIFY_AFTER_HOURS = 12;

/**
 * Called just before a scheduled referral goes out. "wait" leaves it scheduled
 * to try again; an unconfirmed job is not emailed about.
 */
export async function beforeSend(
  input: { runId: string; job: VerifiableJob; verifiedAt: string | null },
  now: Date,
  verify: Verify,
  store: LiveStore & { cancelRun(runId: string): Promise<void> },
): Promise<"send" | "wait" | "cancelled"> {
  const age = input.verifiedAt ? now.getTime() - Date.parse(input.verifiedAt) : Number.POSITIVE_INFINITY;
  const expired = input.job.expiresAt !== null && Date.parse(input.job.expiresAt) <= now.getTime();
  if (age <= REVERIFY_AFTER_HOURS * 3_600_000 && !expired) return "send";

  const status = await checkJob(input.job, verify, store);
  if (status === "live") return "send";
  if (status === "unknown") return "wait";
  await store.cancelRun(input.runId);
  return "cancelled";
}
