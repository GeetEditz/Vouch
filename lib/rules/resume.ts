/**
 * RulesResumeParser: text in, fields out. Cases: docs/rules/resume-parser-cases.md.
 * Never guesses: anything unsure is left empty and named in `missed`. Never throws.
 */
import { mergedMonths, parseDateRanges, statedYears, yearsFromMonths, type Interval } from "./dates.ts";
import {
  DEGREE_WORDS,
  HEADINGS,
  HONORIFIC,
  NOT_A_NAME,
  NOT_PORTFOLIO,
  ROLE_WORDS,
  type Section,
} from "./data/resume.ts";
import { findSkills, type FoundSkill } from "./skills.ts";

export type WorkEntry = { title: string; company: string; period: string; internship: boolean };
export type EducationEntry = { degree: string; school: string; year: string };

export type ResumeFields = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  /** A city we recognise from the top of the resume; empty when unsure. */
  location: string;
  links: { linkedin: string; github: string; portfolio: string };
  skills: string[];
  familiarSkills: string[];
  /** Full-time only. null when it can't be worked out. */
  experienceYears: number | null;
  internshipMonths: number;
  work: WorkEntry[];
  education: EducationEntry[];
};

export type ResumeResult = {
  status: "ok" | "partial" | "no_text";
  fields: ResumeFields;
  missed: string[];
  matched: string[];
  /** The skills section split into its entries, for the miss log. */
  skillEntries: string[];
};

export const MAX_CHARS = 50_000;
export const MIN_CHARS = 100;
const MAX_SKILLS = 60;

const emptyFields = (): ResumeFields => ({
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  links: { linkedin: "", github: "", portfolio: "" },
  skills: [],
  familiarSkills: [],
  experienceYears: null,
  internshipMonths: 0,
  work: [],
  education: [],
});

/** Undo the damage PDF export does to text. Cases F2, F13–F15. */
export function normaliseText(raw: string): string {
  let text = raw
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(/[   ]/g, " ")
    .replace(/[​-‍﻿\u0000]/g, "")
    .replace(/[-▪●○‣⁃]/g, "•")
    .replace(/[“”]/g, '"')
    .replace(/([a-z])-\n([a-z])/g, "$1$2")
    .replace(/[ \t]+/g, " ");

  // "E X P E R I E N C E" → "EXPERIENCE"
  text = text.replace(/^(?:[A-Z] ){3,}[A-Z]$/gm, (line) => line.replace(/ /g, ""));

  // Lines repeated on three or more pages' worth are headers or footers.
  const lines = text.split("\n").map((l) => l.trim());
  const seen = new Map<string, number>();
  for (const line of lines) if (line.length > 8) seen.set(line, (seen.get(line) ?? 0) + 1);
  return lines
    .filter((line) => (seen.get(line) ?? 0) < 3)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function headingOf(line: string): { section: Section; rest: string } | null {
  const cleaned = line.replace(/^[•\-*#\s]+|[\s\-_=]+$/g, "");
  const inline = /^([A-Za-z &]{3,40}?)\s*:\s*(.*)$/.exec(cleaned);
  const name = (inline ? inline[1]! : cleaned).toLowerCase().replace(/&/g, "and").trim();
  for (const [section, phrases] of Object.entries(HEADINGS) as [Section, string[]][]) {
    if (phrases.includes(name)) return { section, rest: inline?.[2] ?? "" };
  }
  return null;
}

type Blocks = { header: string[]; sections: Map<Section, string[]>; unknown: string[] };

function splitSections(text: string): Blocks {
  const header: string[] = [];
  const sections = new Map<Section, string[]>();
  const unknown: string[] = [];
  let current: Section | null = null;
  let lines = header;

  for (const line of text.split("\n")) {
    const heading = headingOf(line);
    if (heading) {
      current = heading.section;
      lines = sections.get(current) ?? [];
      sections.set(current, lines);
      if (heading.rest) lines.push(heading.rest);
      continue;
    }
    // A short all-caps line we don't know ends the section rather than polluting it.
    if (current && /^[A-Z][A-Z &/]{3,30}$/.test(line) && !findSkills(line, { listing: true }).length) {
      unknown.push(line);
      current = null;
      lines = [];
      continue;
    }
    lines.push(line);
  }
  return { header, sections, unknown };
}

const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, (c) => c.toUpperCase());

function findName(header: string[]): { name: string; headline: string } {
  for (const [index, raw] of header.slice(0, 6).entries()) {
    const line = raw.trim();
    if (!line || NOT_A_NAME.test(line)) continue;
    if (/@|https?:|www\.|\.com\b|\d{5,}/i.test(line)) continue;

    const [first, ...rest] = line.split(/\s*[|•]\s*|\s+[–—-]\s+|,\s*/);
    const candidate = first!.replace(HONORIFIC, "").trim();
    const words = candidate.split(/\s+/);
    const looksLikeName =
      words.length <= 5 && candidate.length >= 2 && candidate.length <= 60 && /^[\p{L}\p{M}][\p{L}\p{M}.' -]*$/u.test(candidate) && !ROLE_WORDS.test(candidate);
    if (!looksLikeName) continue;

    const name = candidate === candidate.toUpperCase() && /[A-Z]/.test(candidate) ? titleCase(candidate) : candidate;
    const next = header.slice(index + 1).find((l) => l.trim());
    const headline = [rest.join(" "), next ?? ""].find((t) => ROLE_WORDS.test(t) && !/@|https?:/.test(t) && t.length <= 90);
    return { name, headline: headline?.split(/\s*[|•]\s*/)[0]?.trim() ?? "" };
  }
  return { name: "", headline: "" };
}

function findPhone(text: string): string {
  const indian = /(?<![\d])(?:\+?\(?91\)?[\s-]?|0)?([6-9](?:[\s-]?\d){9})(?!\d)/.exec(text);
  if (indian) return `+91${indian[1]!.replace(/\D/g, "")}`;
  const foreign = /\+(?!91)\d{1,3}[\s-]?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{2,4}/.exec(text);
  return foreign ? foreign[0].trim() : "";
}

/** Cities worth recognising; anything else is left for the person to type. */
const CITIES = [
  "navi mumbai", "new delhi", "bengaluru", "bangalore", "mumbai", "pune", "delhi", "noida", "gurgaon", "gurugram", "hyderabad",
  "chennai", "kolkata", "ahmedabad", "jaipur", "indore", "chandigarh", "kochi", "coimbatore", "nagpur", "nashik", "lucknow",
  "surat", "bhopal", "thane", "vadodara", "mysuru", "mysore", "visakhapatnam", "thiruvananthapuram", "ghaziabad", "faridabad",
  "kolhapur", "aurangabad", "pimpri", "chinchwad", "bhubaneswar", "patna", "ranchi", "dehradun", "mangaluru", "mangalore",
];
const CITY_PATTERN = new RegExp(`(?<![\\p{L}])(${CITIES.join("|")})(?![\\p{L}])`, "iu");

/** A city named near the top of the resume, where the contact line is. */
export function findLocation(header: string[]): string {
  for (const raw of header.slice(0, 10)) {
    const line = raw.trim();
    if (!line || line.length > 160 || /^(experience|education|skills)\b/i.test(line)) continue;
    const labelled = /^(?:location|address|city|based in)\s*:\s*(.+)$/i.exec(line);
    const match = CITY_PATTERN.exec(labelled ? labelled[1]! : line);
    if (match) return titleCase(match[1]!);
  }
  return "";
}

function findLinks(text: string) {
  const linkedin = /linkedin\.com\/in\/([A-Za-z0-9\-_%]+)/i.exec(text);
  const github = /github\.com\/([A-Za-z0-9-]+)/i.exec(text);
  const portfolio = [...text.matchAll(/(?<![@\w])(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+\.(?:dev|me|io|in|com|net|app|tech|xyz))(\/[^\s|,)]*)?/gi)].find(
    (m) => !NOT_PORTFOLIO.test(m[0]) && !/^(node|next|vue|express|nest|socket|chart|d)\.(js|io)$/i.test(m[1]!) && !/asp\.net/i.test(m[0]) && /^(https?:\/\/|www\.)|\.(dev|me)\b/i.test(m[0]),
  );
  return {
    linkedin: linkedin ? `https://www.linkedin.com/in/${linkedin[1]}` : "",
    github: github ? `https://github.com/${github[1]}` : "",
    portfolio: portfolio ? `https://${portfolio[1]}${portfolio[2] ?? ""}`.replace(/\/$/, "") : "",
  };
}

const stripDates = (line: string, ranges: Interval[]) =>
  ranges.reduce((out, r) => out.replace(r.text, ""), line).replace(/[()|]\s*$|^\s*[()|,–—-]+|[\s,|–—-]+$/g, "").trim();

function splitRole(line: string): { title: string; company: string } {
  const parts = line.split(/\s+(?:at|@)\s+|\s*[|]\s*|\s+[–—-]\s+|,\s+|\s*:\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return { title: line.trim(), company: "" };
  const [a, b] = parts as [string, string];
  if (ROLE_WORDS.test(a)) return { title: a, company: b };
  if (ROLE_WORDS.test(b)) return { title: b, company: a };
  return { title: line.trim(), company: "" };
}

type Parsed = { entry: WorkEntry; ranges: Interval[] };

/** Each date range marks one role; its title is on the same line or just above. */
function parseWork(lines: string[], internshipSection: boolean, now: Date, missed: string[]): Parsed[] {
  const out: Parsed[] = [];
  const used = new Set<number>();
  for (const [index, line] of lines.entries()) {
    const { ranges, rejected } = parseDateRanges(line, now);
    if (rejected.length) missed.push(`dates: ${rejected[0]}`);
    if (!ranges.length) continue;

    let label = stripDates(line, ranges);
    if (!ROLE_WORDS.test(label)) {
      // Look up to two lines back for the role.
      for (let back = index - 1; back >= Math.max(0, index - 2); back--) {
        const above = lines[back]!.trim();
        if (used.has(back) || !above || above.startsWith("•")) continue;
        label = label ? `${above} | ${label}` : above;
        used.add(back);
        if (ROLE_WORDS.test(above)) break;
      }
    }
    const below = lines[index + 1]?.trim() ?? "";
    const role = splitRole(label);
    const { title } = role;
    let { company } = role;
    if (!company && below && below.length <= 60 && !below.startsWith("•") && !ROLE_WORDS.test(below) && !parseDateRanges(below, now).ranges.length) {
      company = below;
    }
    if (/freelanc|self[\s-]employed/i.test(`${title} ${company}`)) company ||= "Freelance";

    const internship = internshipSection || /\bintern(ship)?\b|\btrainee\b/i.test(`${title} ${label}`);
    out.push({ entry: { title, company, period: ranges[0]!.text, internship }, ranges });
  }
  return out;
}

const YEARS = /\b(19|20)\d{2}\b/g;
const INSTITUTE = /\b(institute|university|college|school|polytechnic|academy|vidyalaya|iit|nit|iiit)\b/i;
const withoutYears = (line: string) =>
  line
    .replace(/\(?\b(19|20)\d{2}\b\s*(?:[-–—]\s*(?:(19|20)\d{2}\b|present))?\)?/gi, "")
    // Separators left dangling once the years are gone.
    .replace(/[\s|,–—-]+$/, "")
    .trim();

/** The institution is on the degree line, or on its own line just above or below. */
function parseEducation(lines: string[]): EducationEntry[] {
  const out: EducationEntry[] = [];
  const claimed = new Set<number>();
  const isSchoolLine = (i: number) => {
    const line = lines[i];
    return line !== undefined && !claimed.has(i) && INSTITUTE.test(line) && !DEGREE_WORDS.test(line);
  };

  for (const [index, raw] of lines.entries()) {
    if (!DEGREE_WORDS.test(raw)) continue;
    const line = raw.replace(/\b(c?gpa|percentage|aggregate)\s*[:\-]?\s*[\d.]+\s*(\/\s*10|%)?|[\d.]+\s*%/gi, "");
    const parts = withoutYears(line).split(/\s*[|,]+\s*|\s+[–—-]\s+|\s+from\s+|\s+at\s+/i).map((p) => p.trim()).filter(Boolean);
    const degree = parts.find((p) => DEGREE_WORDS.test(p)) ?? "";
    let school = parts.find((p) => p !== degree) ?? "";

    let neighbour = "";
    let next = index + 1;
    if (!school) {
      const at = isSchoolLine(index - 1) ? index - 1 : isSchoolLine(index + 1) ? index + 1 : null;
      if (at !== null) {
        claimed.add(at);
        // Degree, school, then the years on a line of their own.
        if (at === index + 1) next = index + 2;
        neighbour = lines[at]!;
        school = withoutYears(neighbour).split(/\s*[|,]+\s*/)[0]!.trim();
      }
    }
    const below = lines[next] ?? "";
    const years = line.match(YEARS) ?? neighbour.match(YEARS) ?? (DEGREE_WORDS.test(below) ? null : below.match(YEARS)) ?? [];
    out.push({ degree, school, year: years.at(-1) ?? "" });
  }
  return out.slice(0, 10);
}

function parseSkills(blocks: Blocks, text: string): FoundSkill[] {
  const listed = blocks.sections.get("skills");
  const fromList = listed ? findSkills(listed.join("\n"), { listing: true }) : [];
  const elsewhere = findSkills(text);
  const merged = new Map(elsewhere.map((s) => [s.skill, s]));
  // The skills section is the person's own statement, so its level wins.
  for (const skill of fromList) merged.set(skill.skill, { ...skill, count: (merged.get(skill.skill)?.count ?? 0) + skill.count });
  return [...merged.values()].sort((a, b) => b.count - a.count).slice(0, MAX_SKILLS);
}

export function parseResumeText(raw: string, now: Date = new Date(), linkAnnotations: string[] = []): ResumeResult {
  const fields = emptyFields();
  const missed: string[] = [];
  const matched: string[] = [];

  const normalised = normaliseText(raw);
  if (normalised.replace(/\s/g, "").length < MIN_CHARS) {
    return { status: "no_text", fields, missed: ["text"], matched, skillEntries: [] };
  }
  const truncated = normalised.length > MAX_CHARS;
  const text = normalised.slice(0, MAX_CHARS);
  if (truncated) missed.push("long document: only the first part was read");

  const blocks = splitSections(text);
  for (const heading of blocks.unknown) missed.push(`heading: ${heading}`);
  if (blocks.sections.size) matched.push(...[...blocks.sections.keys()].map((s) => `section: ${s}`));
  else missed.push("section headings");

  const { name, headline } = findName(blocks.header);
  fields.fullName = name;
  fields.headline = headline;

  const everything = `${text}\n${linkAnnotations.join("\n")}`;
  const emails = [...new Set((everything.replace(/([\w.+-]) ?@ ?([\w-])/g, "$1@$2").match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []).map((e) => e.toLowerCase().replace(/\.$/, "")))];
  fields.email = emails[0] ?? "";
  if (emails.length > 1) missed.push(`other emails: ${emails.length - 1}`);
  fields.phone = findPhone(text);
  fields.location = findLocation(blocks.header);
  fields.links = findLinks(everything);

  const skills = parseSkills(blocks, text);
  fields.skills = skills.filter((s) => s.level === "core").map((s) => s.skill);
  fields.familiarSkills = skills.filter((s) => s.level === "familiar").map((s) => s.skill);

  const experienceLines = blocks.sections.get("experience") ?? [];
  const internLines = blocks.sections.get("internship") ?? [];
  const roles = [...parseWork(experienceLines, false, now, missed), ...parseWork(internLines, true, now, missed)];
  fields.work = roles.map((r) => r.entry).slice(0, 20);

  const full = roles.filter((r) => !r.entry.internship).flatMap((r) => r.ranges);
  fields.internshipMonths = mergedMonths(roles.filter((r) => r.entry.internship).flatMap((r) => r.ranges));

  const stated = statedYears(text);
  if (full.length) {
    fields.experienceYears = yearsFromMonths(mergedMonths(full));
    matched.push("experience: from dates");
    if (stated !== null && Math.abs(stated - fields.experienceYears) > 1) {
      missed.push(`experience: resume says ${stated} years, dates add up to ${fields.experienceYears}`);
    }
  } else if (stated !== null) {
    fields.experienceYears = stated;
    matched.push("experience: stated");
  } else if (roles.length || /\bfresher\b|\bfinal year\b|\bpursuing\b/i.test(text)) {
    // Internships only, or a student: zero, not unknown.
    fields.experienceYears = 0;
    matched.push("experience: fresher");
  }

  fields.education = parseEducation(blocks.sections.get("education") ?? []);
  if (!fields.headline) {
    fields.headline = roles.find((r) => !r.entry.internship)?.entry.title ?? "";
  }

  if (!fields.fullName) missed.push("name");
  if (!fields.email) missed.push("email");
  if (!fields.location) missed.push("location");
  if (!fields.skills.length) missed.push("skills");
  if (fields.experienceYears === null) missed.push("experience");

  const complete = fields.fullName && fields.skills.length && fields.experienceYears !== null && blocks.sections.size;
  // "Languages: Java, Go" lists Java and Go; the label before the colon is not a skill.
  const skillEntries = (blocks.sections.get("skills") ?? [])
    .flatMap((line) => line.replace(/^[^:]{1,40}:/, "").split(/[,;|•·()/]| - /))
    .map((entry) => entry.trim())
    .filter(Boolean);
  return { status: complete && !truncated ? "ok" : "partial", fields, missed, matched, skillEntries };
}
