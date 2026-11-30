/**
 * Autopilot's morning choice: which jobs to run for one user. The database still
 * enforces limits, pauses, blocks and closed jobs when each run is created.
 */
import { pickLiveJobs, type LiveStore, type Verify } from "../jobs/live.ts";
import type { VerifiableJob } from "../jobs/verify.ts";

export type Candidate = {
  jobId: string;
  companyId: string;
  score: number;
  alreadyRun: boolean;
  blocked: boolean;
  duplicate: boolean;
};

export type AutopilotUser = {
  userId: string;
  timezone: string;
  mode: "autopilot" | "manual";
  minScore: number;
  /** Runs still allowed today, after the plan and the user's own maximum. */
  runsLeft: number;
  paused: boolean;
  gmailConnected: boolean;
};

export const COOLING_DAYS = 60;
const PLAN_FROM = 8 * 60 + 30;
const PLAN_UNTIL = 9 * 60;
/** Extra candidates to look at, because some will turn out to be closed. */
const SPARE = 3;

/** Between 08:30 and 09:00 where the user is. */
export function isPlanningTime(now: Date, timezone: string): boolean {
  let clock: string;
  try {
    clock = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  } catch {
    return false;
  }
  const [hours, minutes] = clock.split(":").map(Number);
  const at = hours! * 60 + minutes!;
  return at >= PLAN_FROM && at < PLAN_UNTIL;
}

export const eligible = (user: AutopilotUser) =>
  user.mode === "autopilot" && !user.paused && user.gmailConnected && user.runsLeft > 0;

/** Best first: good enough, new to the user, and one job per company. */
export function chooseCandidates(
  candidates: readonly Candidate[],
  options: { minScore: number; recentCompanies: ReadonlySet<string>; wanted: number },
): Candidate[] {
  const companies = new Set(options.recentCompanies);
  const chosen: Candidate[] = [];
  for (const candidate of [...candidates].sort((a, b) => b.score - a.score || a.jobId.localeCompare(b.jobId))) {
    if (chosen.length >= options.wanted) break;
    if (candidate.score < options.minScore || candidate.alreadyRun || candidate.blocked || candidate.duplicate) continue;
    if (companies.has(candidate.companyId)) continue;
    companies.add(candidate.companyId);
    chosen.push(candidate);
  }
  return chosen;
}

export type PlanStore = LiveStore & {
  candidates(userId: string, minScore: number, limit: number): Promise<Candidate[]>;
  /** Companies with a run in the last `COOLING_DAYS` days. */
  recentCompanies(userId: string): Promise<Set<string>>;
  verifiable(jobIds: string[]): Promise<VerifiableJob[]>;
  /** false when the database refused it. */
  createRun(userId: string, jobId: string): Promise<boolean>;
};

export async function planFor(user: AutopilotUser, store: PlanStore, verify: Verify): Promise<number> {
  if (!eligible(user)) return 0;
  const [candidates, recent] = await Promise.all([
    store.candidates(user.userId, user.minScore, 100),
    store.recentCompanies(user.userId),
  ]);
  const chosen = chooseCandidates(candidates, {
    minScore: user.minScore,
    recentCompanies: recent,
    wanted: user.runsLeft + SPARE,
  });
  if (!chosen.length) return 0;

  const found = await store.verifiable(chosen.map((c) => c.jobId));
  const inOrder = chosen.flatMap((c) => found.filter((job) => job.id === c.jobId));
  // Closed and unconfirmed jobs are skipped, and the next best takes their place.
  const live = await pickLiveJobs(inOrder, user.runsLeft, verify, store);

  let created = 0;
  for (const job of live) {
    if (await store.createRun(user.userId, job.id)) created++;
  }
  return created;
}
