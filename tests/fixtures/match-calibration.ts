/**
 * Real public postings (derived fields only) against three fictional candidates,
 * labelled by hand. The fitted set was used to choose the weights; the holdout
 * was labelled afterwards. See docs/rules/match-calibration.md.
 */
import type { CandidateProfile, MatchableJob } from "@/lib/rules/matcher";

import fitted from "./match-calibration.json";
import holdout from "./match-holdout.json";

export type Label = "good" | "ok" | "bad";
export const PROFILE_NAMES = ["fresher", "fullstack", "backend"] as const;
export type ProfileName = (typeof PROFILE_NAMES)[number];

const base = { familiarSkills: [], headline: "", remoteOk: true, blockedNames: [], blockedDomains: [] };

export const PROFILES: Record<ProfileName, CandidateProfile> = {
  fresher: {
    ...base,
    skills: ["javascript", "react", "html", "css", "java", "python", "git", "mysql", "data structures", "algorithms"],
    experienceYears: 0,
    internshipMonths: 6,
    targetRoles: ["Software Engineer", "Frontend Developer"],
    locations: ["Bengaluru", "Hyderabad", "Pune"],
  },
  fullstack: {
    ...base,
    skills: ["react", "node.js", "typescript", "javascript", "postgresql", "mongodb", "aws", "docker", "git", "html", "css", "rest api"],
    experienceYears: 2,
    internshipMonths: 0,
    targetRoles: ["Full Stack Developer", "Software Engineer"],
    locations: ["Bengaluru", "Hyderabad"],
  },
  backend: {
    ...base,
    skills: ["java", "go", "python", "kubernetes", "microservices", "aws", "kafka", "postgresql", "distributed systems", "docker", "redis", "rest api"],
    familiarSkills: ["scala"],
    experienceYears: 5,
    internshipMonths: 0,
    targetRoles: ["Backend Engineer", "Software Engineer"],
    locations: ["Bengaluru", "Pune"],
  },
};

/** Rebuilds the parts of a description the matcher reads. */
function description(required: string[] | null, preferred: string[] | null): string | null {
  const parts: string[] = [];
  if (required?.length) parts.push("Requirements", required.join(", "));
  if (preferred?.length) parts.push("Nice to have", preferred.join(", "));
  return parts.length ? parts.join("\n") : null;
}

export const NOW = new Date("2026-11-30T12:00:00Z");

const pairsOf = (rows: typeof fitted | typeof holdout) =>
  rows.flatMap((row) =>
    PROFILE_NAMES.map((profile) => ({
      id: `${row.n} ${profile}`,
      n: row.n,
      profile,
      company: row.company,
      title: row.title,
      label: row.labels[profile].label as Label,
      reason: row.labels[profile].reason,
      job: {
        title: row.title,
        companyName: row.company,
        companyDomain: null,
        locations: row.locations,
        remote: row.remote,
        expMin: row.expMin,
        expMax: row.expMax,
        skills: row.skills,
        description: description(row.required, row.preferred),
        // Recency is the same for all, so it can't hide a scoring problem.
        postedAt: "2026-11-24T00:00:00Z",
        firstSeenAt: null,
        closed: false,
      } satisfies MatchableJob,
    })),
  );

export const FITTED = pairsOf(fitted);
export const HOLDOUT = pairsOf(holdout);

export const band = (score: number): Label => (score >= 70 ? "good" : score >= 50 ? "ok" : "bad");
