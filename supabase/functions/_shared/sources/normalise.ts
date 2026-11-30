/** One deterministic path from what a board said to what we store. Unknown stays null. */
import { INDIAN_STATES } from "../../../../lib/rules/data/cities.ts";
import { parseExperience } from "../../../../lib/rules/experience.ts";
import { parseLocations } from "../../../../lib/rules/locations.ts";
import { parseSalaryInr } from "../../../../lib/rules/salary.ts";
import { findSkills, normaliseSkillList } from "../../../../lib/rules/skills.ts";
import { cleanTitle, isGenericTitle, isNonEngineering, titleGroups } from "../../../../lib/rules/titles.ts";
import type { RawJob } from "./types.ts";

export type NormalisedJob = {
  externalId: string;
  title: string;
  company: string;
  companyDomain: string | null;
  companySize: number | null;
  locations: string[];
  remote: boolean | null;
  employmentType: string | null;
  expMin: number | null;
  expMax: number | null;
  salaryMinInr: number | null;
  salaryMaxInr: number | null;
  skills: string[];
  /** null means "not fetched this time": keep what is stored. */
  description: string | null;
  url: string;
  applyUrl: string | null;
  postedAt: string | null;
  expiresAt: string | null;
  fingerprint: string;
};

const MAX_DESCRIPTION = 20_000;
const TECH_WORDS = /\b(engineer|developer|software|programmer|architect|devops|data|sde|sdet|technology|technical lead|full[\s-]?stack|front[\s-]?end|back[\s-]?end)\b/i;

/** Tech-only filter: the title reads as a tech role, or the job lists real tech skills. */
export function isTechRole(title: string, skills: readonly string[]): boolean {
  if (isNonEngineering(title)) return false;
  if (titleGroups(title).length || isGenericTitle(title) || TECH_WORDS.test(title)) return true;
  return skills.filter((s) => !["excel", "advanced excel", "jira", "agile"].includes(s)).length >= 3;
}

const slug = (text: string) => text.toLowerCase().replace(/\b(pvt|private|ltd|limited|inc|llp|technologies|labs)\b/g, "").replace(/[^a-z0-9]+/g, "");

/** Same company, role and city from two sources means one job. */
export function fingerprint(company: string, title: string, city: string): string {
  return `${slug(company)}|${slug(cleanTitle(title))}|${city.toLowerCase()}`;
}

export function normaliseJob(raw: RawJob): NormalisedJob {
  const description = raw.description?.slice(0, MAX_DESCRIPTION) ?? null;
  const places = parseLocations(raw.locations);
  const fromText = findSkills(`${raw.title}\n${description ?? ""}`).map((s) => s.skill);
  const skills = [...new Set([...normaliseSkillList(raw.tags ?? []), ...fromText])].slice(0, 25);
  const experience = parseExperience(`${raw.title}\n${description ?? ""}`);
  const salary = raw.salaryLabel ? parseSalaryInr(raw.salaryLabel) : { min: null, max: null };
  const locations = raw.locations.map((l) => l.trim()).filter(Boolean).slice(0, 10);

  return {
    externalId: raw.externalId,
    title: raw.title.replace(/\s+/g, " ").trim().slice(0, 200),
    company: raw.company.trim().slice(0, 120),
    companyDomain: raw.companyDomain?.toLowerCase() ?? null,
    companySize: raw.companySize ?? null,
    locations,
    remote: raw.remote ?? places.remote,
    employmentType: raw.employmentType ?? null,
    expMin: experience.min === null ? null : Math.floor(experience.min),
    expMax: experience.max === null ? null : Math.ceil(experience.max),
    salaryMinInr: raw.salaryMinInr ?? salary.min,
    salaryMaxInr: raw.salaryMaxInr ?? salary.max,
    skills,
    description,
    url: raw.url,
    applyUrl: raw.applyUrl ?? null,
    postedAt: raw.postedAt ?? null,
    expiresAt: raw.expiresAt ?? null,
    fingerprint: fingerprint(raw.company, raw.title, places.cities[0] ?? ""),
  };
}

const INDIA = /\bindia\b/i;

/** India-relevant: an Indian city, an India mention, or remote that isn't restricted elsewhere. */
export function isRelevantLocation(locations: readonly string[], remote: boolean | null): boolean {
  const places = parseLocations(locations);
  if (places.cities.length || places.anywhere || locations.some((l) => INDIA.test(l) || INDIAN_STATES.test(l))) return true;
  if (places.foreignOnly) return false;
  // A bare "Remote" with no country is open; no location at all is unknown, so keep it.
  if (!locations.length) return true;
  return (remote ?? places.remote) === true && locations.every((l) => /^\W*(fully )?(remote|work from (home|anywhere)|anywhere|worldwide|global)\W*$/i.test(l));
}
