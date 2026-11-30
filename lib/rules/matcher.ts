/**
 * RulesJobMatcher. Cases: docs/rules/job-matcher-cases.md and review-outcome.md.
 * Pure and total: any input produces a result.
 */
import { INTERN_TITLE, JUNIOR_TITLE, LEVEL_THREE, SENIOR_TITLE, SENIOR_WORD } from "./data/titles.ts";
import { isFresherRole, parseExperience, type ExperienceRange } from "./experience.ts";
import { parseLocations, sameArea } from "./locations.ts";
import { canonicalSkill, findSkills, normaliseSkillList } from "./skills.ts";
import { cleanTitle, titleFit } from "./titles.ts";

export type CandidateProfile = {
  skills: string[];
  familiarSkills: string[];
  /** Full-time years. null when unknown. */
  experienceYears: number | null;
  internshipMonths: number;
  targetRoles: string[];
  headline: string;
  locations: string[];
  remoteOk: boolean;
  blockedNames: string[];
  blockedDomains: string[];
};

export type MatchableJob = {
  title: string;
  companyName: string;
  companyDomain: string | null;
  locations: string[];
  remote: boolean | null;
  expMin: number | null;
  expMax: number | null;
  skills: string[];
  description: string | null;
  postedAt: string | null;
  firstSeenAt: string | null;
  closed: boolean;
};

export type Exclusion = "blocked" | "location" | "experience";

export type Match = {
  eligible: boolean;
  excludedBy: Exclusion | null;
  score: number;
  matchedSkills: string[];
  reason: string;
  /** What decided the result, for "Why" in the interface. */
  matched: string[];
};

const DAY = 86_400_000;
/** Internship months that satisfy a fresher or 0–1 year requirement. */
export const INTERNSHIP_MONTHS_FOR_FRESHER = 6;

function locationFits(profile: CandidateProfile, job: MatchableJob): boolean {
  const parsed = parseLocations(job.locations);
  const remote = job.remote ?? parsed.remote;
  if (parsed.foreignOnly) return false;
  if (remote === true && profile.remoteOk) return true;

  const preferred = parseLocations(profile.locations).cities;
  if (!preferred.length) return true;
  if (parsed.anywhere) return true;
  // Unknown is neutral: no recognised city means we can't rule the job out.
  if (!parsed.cities.length) return remote !== true;
  return parsed.cities.some((city) => preferred.some((want) => sameArea(city, want)));
}

function requirement(job: MatchableJob): ExperienceRange {
  if (job.expMin !== null || job.expMax !== null) return { min: job.expMin, max: job.expMax };
  return parseExperience(`${job.title}\n${job.description ?? ""}`);
}

type ExperienceFit = { eligible: boolean; penalty: number; note: string | null };

function experienceFit(profile: CandidateProfile, range: ExperienceRange): ExperienceFit {
  const fits: ExperienceFit = { eligible: true, penalty: 0, note: null };
  const years = profile.experienceYears;
  if (years === null || (range.min === null && range.max === null)) return fits;

  // Substantial internships meet an entry-level requirement.
  if (isFresherRole(range) && years < 1 && profile.internshipMonths >= INTERNSHIP_MONTHS_FOR_FRESHER) {
    return { ...fits, note: "Internships count for this entry-level role" };
  }
  if (range.min !== null && years < range.min - 1) return { eligible: false, penalty: 0, note: null };
  if (range.max !== null && years > range.max) {
    const over = years - range.max;
    if (over >= 3) return { eligible: false, penalty: 0, note: null };
    return { eligible: true, penalty: Math.min(30, Math.round(over * 10)), note: "Above the stated experience" };
  }
  return fits;
}

/** Highest score a job may have given its seniority. null when uncapped. */
function seniorityCap(profile: CandidateProfile, job: MatchableJob, range: ExperienceRange) {
  const title = cleanTitle(job.title);
  const years = profile.experienceYears;
  if (years === null) return null;

  if (INTERN_TITLE.test(title) && years >= 2) return { cap: 30, note: "Internship role" };
  if (years >= 8 && JUNIOR_TITLE.test(title)) return { cap: 40, note: "Junior role" };
  if (years >= 4) return null;
  if (SENIOR_TITLE.test(title) || LEVEL_THREE.test(title)) return { cap: 40, note: "Senior role" };
  const rangeFits = range.min !== null && years >= range.min - 1;
  if (SENIOR_WORD.test(title) && !rangeFits) return { cap: 55, note: "Senior role" };
  return null;
}

function skillOverlap(profile: CandidateProfile, job: MatchableJob) {
  let wanted = normaliseSkillList(job.skills);
  if (!wanted.length) {
    wanted = findSkills(`${job.title}\n${job.description ?? ""}`).map((s) => s.skill);
  }
  const core = new Set(profile.skills.map((s) => canonicalSkill(s) ?? s.toLowerCase()));
  const familiar = new Set(profile.familiarSkills.map((s) => canonicalSkill(s) ?? s.toLowerCase()));
  const matched = wanted.filter((s) => core.has(s) || familiar.has(s));
  const weight = matched.reduce((sum, s) => sum + (core.has(s) ? 1 : 0.5), 0);

  if (!core.size && !familiar.size) {
    return { points: 0, matched: [], summary: "Add skills to your profile" };
  }
  if (!wanted.length) return { points: 30, matched: [], summary: "No skills listed" };

  const denominator = Math.min(wanted.length, 10);
  let points = Math.min(1, weight / denominator) * 60;
  // One listed skill is too little evidence for full marks.
  if (wanted.length === 1) points = Math.min(points, 40);
  return {
    points,
    matched,
    summary: `Matches ${matched.length} of ${wanted.length} skill${wanted.length === 1 ? "" : "s"}`,
  };
}

function recency(job: MatchableJob, now: Date) {
  const stamp = Date.parse(job.postedAt ?? job.firstSeenAt ?? "");
  if (Number.isNaN(stamp)) return { points: 0, days: null };
  const days = Math.max(0, Math.floor((now.getTime() - stamp) / DAY));
  const points = days <= 3 ? 15 : days >= 30 ? 0 : (15 * (30 - days)) / 27;
  return { points, days };
}

const posted = (days: number | null) =>
  days === null ? null : days === 0 ? "Posted today" : days === 1 ? "Posted yesterday" : `Posted ${days} days ago`;

export function matchJob(profile: CandidateProfile, job: MatchableJob, now: Date = new Date()): Match {
  const excluded = (excludedBy: Exclusion, reason: string): Match => ({
    eligible: false,
    excludedBy,
    score: 0,
    matchedSkills: [],
    reason,
    matched: [excludedBy],
  });

  const name = job.companyName.trim().toLowerCase();
  if (
    profile.blockedNames.some((b) => b.trim().toLowerCase() === name) ||
    (job.companyDomain !== null && profile.blockedDomains.includes(job.companyDomain.toLowerCase()))
  ) {
    return excluded("blocked", "Blocked company");
  }
  if (!locationFits(profile, job)) return excluded("location", "Outside your locations");

  const range = requirement(job);
  const experience = experienceFit(profile, range);
  if (!experience.eligible) return excluded("experience", "Outside your experience range");

  const skills = skillOverlap(profile, job);
  const targets = profile.targetRoles.length ? profile.targetRoles : profile.headline ? [profile.headline] : [];
  const title = titleFit(job.title, targets);
  const fresh = recency(job, now);

  let score = skills.points + title.points + fresh.points - experience.penalty;
  const cap = seniorityCap(profile, job, range);
  if (cap) score = Math.min(score, cap.cap);

  const notes = [
    skills.summary,
    title.label ? `Title fits ${title.label}` : null,
    posted(fresh.days),
    cap?.note ?? null,
    experience.note,
    job.closed ? "This job is closed" : null,
  ].filter((note) => note !== null);

  return {
    eligible: true,
    excludedBy: null,
    score: Math.max(0, Math.min(100, Math.round(score))),
    matchedSkills: skills.matched,
    reason: notes.join(" · "),
    matched: [...skills.matched, ...(title.label ? [title.label] : []), ...(cap ? [cap.note] : [])],
  };
}

/** Best first; ties go to the newer job, then a stable id order. */
export function rankMatches<T extends { id: string; score: number; postedAt: string | null }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) =>
      b.score - a.score ||
      (Date.parse(b.postedAt ?? "") || 0) - (Date.parse(a.postedAt ?? "") || 0) ||
      a.id.localeCompare(b.id),
  );
}
