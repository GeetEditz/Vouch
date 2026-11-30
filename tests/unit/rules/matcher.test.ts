/** One test per case in docs/rules/job-matcher-cases.md (as amended by review-outcome.md). */
import { describe, expect, it } from "vitest";

import { matchJob, rankMatches, type CandidateProfile, type MatchableJob, skillOverlap } from "@/lib/rules/matcher";

const NOW = new Date("2026-11-30T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const me = (over: Partial<CandidateProfile> = {}): CandidateProfile => ({
  skills: ["react", "typescript", "next.js", "node.js", "tailwind css"],
  familiarSkills: [],
  experienceYears: 3,
  internshipMonths: 0,
  targetRoles: ["Frontend Engineer"],
  headline: "Frontend Engineer",
  locations: ["Bengaluru"],
  remoteOk: true,
  blockedNames: [],
  blockedDomains: [],
  ...over,
});

const job = (over: Partial<MatchableJob> = {}): MatchableJob => ({
  title: "Frontend Engineer",
  companyName: "Acme",
  companyDomain: "acme.example",
  locations: ["Bangalore"],
  remote: false,
  expMin: 2,
  expMax: 5,
  skills: ["React", "TypeScript"],
  description: null,
  postedAt: daysAgo(1),
  firstSeenAt: daysAgo(1),
  closed: false,
  ...over,
});

const run = (p: Partial<CandidateProfile> = {}, j: Partial<MatchableJob> = {}) => matchJob(me(p), job(j), NOW);

describe("hard filters", () => {
  const cases: [string, Partial<CandidateProfile>, Partial<MatchableJob>, string | null][] = [
    ["H1 blocked by name", { blockedNames: ["ACME "] }, {}, "blocked"],
    ["H1 blocked by domain", { blockedDomains: ["acme.example"] }, {}, "blocked"],
    ["H3 preferred city", {}, { locations: ["Bengaluru"] }, null],
    ["H4 other city, not remote", {}, { locations: ["Pune"] }, "location"],
    ["H5 remote wanted", {}, { locations: ["Pune"], remote: true }, null],
    ["H6 remote not wanted", { remoteOk: false }, { locations: ["Pune"], remote: true }, "location"],
    ["H7 Pan India", {}, { locations: ["Pan India"], remote: null }, null],
    ["H8 remote India only", {}, { locations: ["Remote (India only)"], remote: null }, null],
    ["H9 foreign remote", {}, { locations: ["Remote (US only)"], remote: null }, "location"],
    ["H10 hybrid is its city", {}, { locations: ["Hybrid - Pune"], remote: null }, "location"],
    ["H11 multiple locations", {}, { locations: ["Multiple locations"], remote: null }, null],
    ["H12 one of several", {}, { locations: ["Pune, Bangalore, Chennai"] }, null],
    ["H13 no location", {}, { locations: [], remote: null }, null],
    ["H14 city alias", { locations: ["Bangalore"] }, { locations: ["Bengaluru"] }, null],
    ["H15 NCR", { locations: ["Noida"] }, { locations: ["Delhi NCR"] }, null],
    ["H16 Navi Mumbai", { locations: ["Mumbai"] }, { locations: ["Navi Mumbai"] }, null],
    ["H17 no preference", { locations: [] }, { locations: ["Pune"] }, null],
    ["H18 one year under", { experienceYears: 1 }, { expMin: 2, expMax: 5 }, null],
    ["H19 more than a year under", { experienceYears: 0.5 }, { expMin: 2 }, "experience"],
    ["H21 experience unstated", { experienceYears: 0 }, { expMin: null, expMax: null }, null],
    ["H22 fresher role, too senior by 3", { experienceYears: 4 }, { expMin: 0, expMax: 1 }, "experience"],
    ["H23 5+ years", { experienceYears: 2 }, { expMin: 5, expMax: null }, "experience"],
    ["H23 read from description", { experienceYears: 2 }, { expMin: null, expMax: null, description: "5+ years of experience" }, "experience"],
    ["H24 years unknown", { experienceYears: null }, { expMin: 8, expMax: 10 }, null],
    ["review 3: 3 years over is hidden", { experienceYears: 8 }, { expMin: 2, expMax: 5 }, "experience"],
  ];
  it.each(cases)("%s", (_, profile, listing, excludedBy) => {
    const result = run(profile, listing);
    expect(result.excludedBy).toBe(excludedBy);
    expect(result.eligible).toBe(excludedBy === null);
  });
});

describe("over-qualified penalty (review 3)", () => {
  const at = (years: number) => run({ experienceYears: years }, { expMin: 1, expMax: 4 });
  it("takes 10 points per year over, and says why", () => {
    const base = at(4).score;
    expect(base - at(5).score).toBe(10);
    expect(base - at(6).score).toBe(20);
    expect(at(6).reason).toContain("Above the stated experience");
  });
  it("is capped at 30", () => {
    expect(at(4).score - at(6.9).score).toBe(29);
  });
});

describe("internships for entry-level roles (review 1)", () => {
  const fresher = { experienceYears: 0, internshipMonths: 6 };
  it("notes that 6 months of internships count", () => {
    expect(run(fresher, { expMin: 0, expMax: 1 }).reason).toContain("Internships count");
  });
  it("does not for 5 months, or for a mid-level role", () => {
    expect(run({ ...fresher, internshipMonths: 5 }, { expMin: 0, expMax: 1 }).reason).not.toContain("Internships");
    expect(run(fresher, { expMin: 3 }).excludedBy).toBe("experience");
  });
});

describe("skill overlap", () => {
  // The skill points on their own, before title, recency and caps.
  const points = (p: Partial<CandidateProfile>, j: Partial<MatchableJob>) => Math.round(skillOverlap(me(p), job(j)).points);
  const seven = ["react", "typescript", "next.js", "node.js", "tailwind css", "graphql", "docker"];
  const cases: [string, Partial<CandidateProfile>, Partial<MatchableJob>, number][] = [
    ["K1 5 of 7", {}, { skills: seven }, 43],
    ["required list beats the full tag list", {}, { skills: seven, description: "Requirements\nReact, TypeScript\nNice to have\nGraphQL, Docker" }, 60],
    ["nice-to-haves don't count against", {}, { skills: ["react", "typescript", "graphql"], description: "GraphQL is a plus." }, 60],
    ["K2 all", {}, { skills: ["react", "typescript"] }, 60],
    ["K3 none", {}, { skills: ["java", "spring boot"] }, 0],
    ["K4 no skills anywhere", {}, { skills: [], description: "We need good people." }, 30],
    ["K4 read from description", {}, { skills: [], description: "Stack: React, TypeScript" }, 60],
    ["K5 duplicates", {}, { skills: ["React", "ReactJS", "Java"] }, 30],
    ["K6 aliases", { skills: ["JS"] }, { skills: ["JavaScript", "ECMAScript"] }, 40],
    ["K7 single skill capped", {}, { skills: ["react"] }, 40],
    ["K8 denominator capped at 8", {}, { skills: [...seven, "java", "php", "ruby", "rust", "scala", "kotlin"] }, 38],
    ["K9 candidate has none", { skills: [] }, { skills: ["react"] }, 0],
    ["K10 non-tech words ignored", {}, { skills: ["react", "typescript", "teamwork"] }, 60],
    ["review 2: familiar counts half", { skills: ["react"], familiarSkills: ["java"] }, { skills: ["react", "java"] }, 45],
  ];
  it.each(cases)("%s", (_, profile, listing, expected) => {
    expect(points(profile, listing)).toBe(expected);
  });

  it("lists matched skills", () => {
    expect(run({ familiarSkills: ["graphql"] }, { skills: ["react", "graphql", "java"] }).matchedSkills).toEqual(["react", "graphql"]);
  });
});

describe("title fit", () => {
  const title = (jobTitle: string, targets = ["Frontend Engineer"]) => {
    const listing = { title: jobTitle, skills: ["java"], postedAt: daysAgo(60), expMin: null, expMax: null };
    return run({ targetRoles: targets, experienceYears: null }, listing).score;
  };
  const cases: [string, string, string[], number][] = [
    ["T1 exact", "Frontend Engineer", ["Frontend Engineer"], 40],
    ["T2 full stack group", "MERN Developer", ["Full Stack Developer"], 40],
    ["T3 frontend group", "React Developer", ["Frontend Engineer"], 40],
    ["T4 backend group", "Node Developer", ["Backend Engineer"], 40],
    ["T5 generic vs specific", "Software Engineer", ["Frontend Engineer"], 37],
    ["T6 partial overlap", "Payments Engineer", ["Payments Platform Specialist"], 23],
    ["T7 other speciality", "Backend Developer", ["Frontend Developer"], 0],
    ["T8 noise", "Urgent hiring!! Hiring for SDE 2 | Bangalore", ["Software Engineer"], 37],
    ["T8 emoji and codes", "🚀 React Developer (Immediate joiners) REQ-1234", ["Frontend Engineer"], 40],
    ["T9 caps", "FRONTEND   ENGINEER", ["frontend engineer"], 40],
    ["T11 not engineering", "Business Developer", ["Frontend Developer"], 0],
    ["T12 QA", "QA Engineer", ["Frontend Engineer"], 0],
  ];
  it.each(cases)("%s", (_, jobTitle, targets, expected) => {
    expect(title(jobTitle, targets)).toBe(expected);
  });

  it("T10 falls back to the headline, then neutral", () => {
    const listing = { skills: ["java"], postedAt: daysAgo(60) };
    expect(run({ targetRoles: [] }, listing).score).toBe(40);
    expect(run({ targetRoles: [], headline: "" }, listing).score).toBe(27);
  });
});

describe("recency", () => {
  const points = (postedAt: string | null, firstSeenAt: string | null = null) =>
    run({}, { postedAt, firstSeenAt, title: "Sales Developer", skills: ["java"] }).score;
  it("R1–R3", () => {
    expect(points(daysAgo(3))).toBe(15);
    expect(points(daysAgo(16))).toBe(8);
    expect(points(daysAgo(30))).toBe(0);
    expect(points(daysAgo(90))).toBe(0);
  });
  it("R4 uses first seen, R5 treats the future as today", () => {
    expect(points(null, daysAgo(1))).toBe(15);
    expect(points(null, null)).toBe(0);
    expect(points(daysAgo(-5))).toBe(15);
  });
});

describe("seniority caps", () => {
  const score = (title: string, years: number, listing: Partial<MatchableJob> = {}) =>
    run({ experienceYears: years, targetRoles: [title] }, { title, expMin: null, expMax: null, ...listing }).score;
  const cases: [string, string, number, number][] = [
    ["V1 lead", "Lead Frontend Engineer", 2, 40],
    ["V2 SDE-3", "SDE-3", 2, 40],
    ["V2 Engineer III", "Software Engineer III", 2, 40],
    ["V3 senior unstated", "Senior Frontend Engineer", 2, 55],
    ["V5 junior for 8+", "Junior Frontend Engineer", 9, 40],
    ["V6 intern for 2+", "Frontend Intern", 3, 30],
  ];
  it.each(cases)("%s", (_, title, years, cap) => {
    expect(score(title, years)).toBe(cap);
  });
  it("V4 a stated range that fits removes the senior cap", () => {
    expect(score("Senior Frontend Engineer", 3, { expMin: 3, expMax: 6 })).toBeGreaterThan(55);
  });
  it("V7 SDE-2 is not capped", () => {
    expect(score("SDE-2", 3, { expMin: 2, expMax: 4 })).toBeGreaterThan(55);
  });
  it("does not cap experienced people on senior titles", () => {
    expect(score("Lead Frontend Engineer", 6)).toBeGreaterThan(55);
  });
});

describe("output and ordering", () => {
  it("O1 and O2 explain the score", () => {
    expect(run().reason).toBe("Matches 2 of 2 skills · Title fits Frontend · Posted yesterday");
    expect(run({}, { title: "Lead Frontend Engineer", expMin: null, expMax: null }).reason).toContain("Senior role");
    expect(run({}, { postedAt: daysAgo(0), skills: ["react"] }).reason).toContain("Matches 1 of 1 skill · Title fits Frontend · Posted today");
    expect(run({}, { postedAt: daysAgo(2), closed: true }).reason).toContain("Posted 2 days ago · This job is closed");
  });
  it("O3 ties go to the newer job, then id", () => {
    const items = [
      { id: "b", score: 80, postedAt: daysAgo(2) },
      { id: "c", score: 90, postedAt: null },
      { id: "a", score: 80, postedAt: daysAgo(2) },
      { id: "d", score: 80, postedAt: daysAgo(1) },
      { id: "e", score: 80, postedAt: null },
    ];
    expect(rankMatches(items).map((i) => i.id)).toEqual(["c", "d", "a", "b", "e"]);
  });
  it("O4 stays within 0 and 100", () => {
    expect(run().score).toBeLessThanOrEqual(100);
    expect(run({ experienceYears: 7, skills: [] }, { expMin: 1, expMax: 5, title: "Sales Developer", postedAt: null, firstSeenAt: null }).score).toBe(0);
  });
  it("O6 never throws on garbage", () => {
    const junk = ["", "   ", "💥".repeat(500), "((((", "\u0000", "a".repeat(5000)];
    for (const value of junk) {
      const result = matchJob(
        me({ targetRoles: [value], locations: [value], skills: [value], headline: value }),
        job({ title: value, companyName: value, locations: [value], skills: [value], description: value, postedAt: value, companyDomain: null }),
        NOW,
      );
      expect(result.score).toBeGreaterThanOrEqual(0);
    }
  });
});
