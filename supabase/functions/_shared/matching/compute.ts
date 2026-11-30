/**
 * Recomputes one user's matches with the rules matcher. Storage is injected so the
 * app and the nightly worker share it. Matches for closed jobs are left as they are,
 * so the user still sees them, marked closed.
 */
import { matchJob, type CandidateProfile, type MatchableJob } from "../../../../lib/rules/matcher.ts";

export type OpenJob = MatchableJob & {
  id: string;
  /** Pasted by this user, so it is listed whatever the matcher thinks. */
  pinned?: boolean;
};

export type MatchRow = { job_id: string; score: number; matched_skills: string[]; reasons: string };

export type MatchStore = {
  profile(userId: string): Promise<CandidateProfile | null>;
  /** Open jobs this user may see, one page at a time. */
  openJobs(userId: string, from: number, limit: number): Promise<OpenJob[]>;
  upsert(userId: string, rows: MatchRow[]): Promise<void>;
  remove(userId: string, jobIds: string[]): Promise<void>;
};

const PAGE = 500;

export async function computeMatches(userId: string, store: MatchStore, now: Date): Promise<{ matched: number; dropped: number }> {
  const profile = await store.profile(userId);
  if (!profile) return { matched: 0, dropped: 0 };

  let matched = 0;
  let dropped = 0;
  for (let from = 0; ; from += PAGE) {
    const jobs = await store.openJobs(userId, from, PAGE);
    const keep: MatchRow[] = [];
    const drop: string[] = [];
    for (const job of jobs) {
      const match = matchJob(profile, job, now);
      if (match.eligible || job.pinned) keep.push({ job_id: job.id, score: match.score, matched_skills: match.matchedSkills, reasons: match.reason });
      else drop.push(job.id);
    }
    if (keep.length) await store.upsert(userId, keep);
    if (drop.length) await store.remove(userId, drop);
    matched += keep.length;
    dropped += drop.length;
    if (jobs.length < PAGE) return { matched, dropped };
  }
}
