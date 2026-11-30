/** What Autopilot picks in the morning, and when. */
import { describe, expect, it } from "vitest";

import { chooseCandidates, eligible, isPlanningTime, planFor, type AutopilotUser, type Candidate, type PlanStore } from "@/supabase/functions/_shared/autopilot/plan";
import type { Liveness, VerifiableJob } from "@/supabase/functions/_shared/jobs/verify";

const user = (over: Partial<AutopilotUser> = {}): AutopilotUser => ({
  userId: "u",
  timezone: "Asia/Kolkata",
  mode: "autopilot",
  minScore: 70,
  runsLeft: 2,
  paused: false,
  gmailConnected: true,
  ...over,
});

const candidate = (jobId: string, score: number, over: Partial<Candidate> = {}): Candidate => ({
  jobId,
  companyId: `company-${jobId}`,
  score,
  alreadyRun: false,
  blocked: false,
  duplicate: false,
  ...over,
});

describe("when", () => {
  it.each<[string, string, string, boolean]>([
    ["08:30 India", "2026-11-30T03:00:00Z", "Asia/Kolkata", true],
    ["08:59 India", "2026-11-30T03:29:00Z", "Asia/Kolkata", true],
    ["09:00 India", "2026-11-30T03:30:00Z", "Asia/Kolkata", false],
    ["08:00 India", "2026-11-30T02:30:00Z", "Asia/Kolkata", false],
    ["08:30 London", "2026-11-30T08:30:00Z", "Europe/London", true],
    ["08:30 Nepal", "2026-11-30T02:45:00Z", "Asia/Kathmandu", true],
    ["bad zone", "2026-11-30T03:00:00Z", "Mars/Base", false],
  ])("%s", (_case, at, zone, want) => {
    expect(isPlanningTime(new Date(at), zone)).toBe(want);
  });
});

describe("who", () => {
  it.each<[string, Partial<AutopilotUser>]>([
    ["picks jobs themselves", { mode: "manual" }],
    ["has paused", { paused: true }],
    ["has no Gmail", { gmailConnected: false }],
    ["has no runs left", { runsLeft: 0 }],
  ])("skips a user who %s", (_why, over) => {
    expect(eligible(user(over))).toBe(false);
  });
});

describe("which jobs", () => {
  it("takes the best new ones, one per company, skipping recent companies", () => {
    const chosen = chooseCandidates(
      [
        candidate("low", 60),
        candidate("run", 99, { alreadyRun: true }),
        candidate("blocked", 98, { blocked: true }),
        candidate("copy", 97, { duplicate: true }),
        candidate("recent", 96, { companyId: "old" }),
        candidate("b", 80, { companyId: "same" }),
        candidate("a", 90, { companyId: "same" }),
        candidate("c", 75),
      ],
      { minScore: 70, recentCompanies: new Set(["old"]), wanted: 5 },
    );
    expect(chosen.map((c) => c.jobId)).toEqual(["a", "c"]);
  });
});

describe("planning", () => {
  function store(jobs: Candidate[], refuse: string[] = []) {
    const log: string[] = [];
    const planStore: PlanStore = {
      candidates: async () => jobs,
      recentCompanies: async () => new Set(),
      verifiable: async (ids) =>
        [...ids].reverse().map((id): VerifiableJob => ({ id, source: "greenhouse", externalId: id, url: null, board: null, expiresAt: null, isDemo: false })),
      createRun: async (_u, id) => (refuse.includes(id) ? false : (log.push(`run ${id}`), true)),
      markLive: async () => undefined,
      markClosed: async (id) => void log.push(`closed ${id}`),
    };
    return { planStore, log };
  }
  const jobs = ["a", "b", "c", "d", "e"].map((id, i) => candidate(id, 95 - i));
  const answers = (by: Record<string, Liveness>) => async (job: VerifiableJob) => by[job.id] ?? "live";

  it("runs only jobs confirmed open, best first, up to the day's allowance", async () => {
    const { planStore, log } = store(jobs);
    expect(await planFor(user(), planStore, answers({ a: "closed", b: "unknown" }))).toBe(2);
    expect(log).toEqual(["closed a", "run c", "run d"]);
  });

  it("counts only runs the database accepted", async () => {
    const { planStore } = store(jobs, ["a"]);
    expect(await planFor(user(), planStore, answers({}))).toBe(1);
  });

  it("does nothing for an ineligible user or with nothing to choose", async () => {
    expect(await planFor(user({ paused: true }), store(jobs).planStore, answers({}))).toBe(0);
    expect(await planFor(user(), store([]).planStore, answers({}))).toBe(0);
  });
});
