import { AMBIGUOUS_SKILLS, FAMILIAR_MARKERS, NEGATIONS, SKILLS } from "./data/skills.ts";

export type SkillLevel = "core" | "familiar";
export type FoundSkill = { skill: string; level: SkillLevel; count: number };

const BY_NAME = new Map<string, string>(
  SKILLS.flatMap(({ canonical, aliases }) =>
    [canonical, ...aliases].map((name) => [name, canonical] as [string, string]),
  ),
);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Longest first, so "react native" wins over "react".
const PATTERN = new RegExp(
  `(?<![A-Za-z0-9+#])(?:${[...BY_NAME.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join("|")})(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`,
  "gi",
);

/** The canonical name for a single skill string, or null if it isn't one we know. */
export function canonicalSkill(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s+v?\d+(\.\d+)*$/, "");
  return BY_NAME.get(raw.trim().toLowerCase()) ?? BY_NAME.get(cleaned) ?? null;
}

const DELIMITER = /[,|/•·;:()[\]\t\n]/;

/** Is the match a list item on its own, e.g. between commas? */
function isListItem(text: string, start: number, end: number, familiar: boolean): boolean {
  const before = text.slice(0, start).replace(/ +$/, "");
  const after = text.slice(end).replace(/^ +/, "").replace(/^v?\d+(\.\d+)*/, "").replace(/^ +/, "");
  const opens = familiar || before === "" || DELIMITER.test(before.at(-1)!) || /(^|\n)\s*[-*]$/.test(before) || /\b(and|&)$/i.test(before);
  const closes = after === "" || DELIMITER.test(after[0]!) || after[0] === "." || /^(and|&)\b/i.test(after);
  return opens && closes;
}

function lineAround(text: string, start: number): string {
  const from = text.lastIndexOf("\n", start) + 1;
  const to = text.indexOf("\n", start);
  return text.slice(from, to === -1 ? text.length : to);
}

/** The words leading up to a match within the same clause. */
function clauseBefore(text: string, start: number): string {
  const head = text.slice(Math.max(0, start - 160), start).toLowerCase();
  const parts = head.split(/[.!?;\n]|\bbut\b|\bwhile\b|\balthough\b/);
  return parts.at(-1)!;
}

const includesPhrase = (haystack: string, phrases: string[]) =>
  phrases.some((phrase) => new RegExp(`(^|\\W)${escape(phrase)}(\\W|$)`).test(haystack));

/**
 * Skills mentioned in a piece of text.
 * `listing` means the text is a skills list, which lets short ambiguous names count.
 */
export function findSkills(text: string, options: { listing?: boolean } = {}): FoundSkill[] {
  const found = new Map<string, FoundSkill>();

  for (const match of text.matchAll(PATTERN)) {
    const raw = match[0];
    const skill = BY_NAME.get(raw.toLowerCase())!;
    const start = match.index;
    const end = start + raw.length;

    const clause = clauseBefore(text, start);
    if (includesPhrase(clause, NEGATIONS)) continue;
    const familiar = includesPhrase(clause, FAMILIAR_MARKERS);

    if (AMBIGUOUS_SKILLS.has(raw.toLowerCase())) {
      if (!isListItem(text, start, end, familiar)) continue;
      // Outside a skills section, the line must clearly be about technologies.
      // "Familiar with Rust and Kafka" already says so, so one neighbour is enough.
      if (!options.listing) {
        const others = [...lineAround(text, start).matchAll(PATTERN)].filter(
          (m) => !AMBIGUOUS_SKILLS.has(m[0].toLowerCase()),
        );
        if (others.length < (familiar ? 1 : 2)) continue;
      }
    }

    const level: SkillLevel = familiar ? "familiar" : "core";

    const existing = found.get(skill);
    if (!existing) found.set(skill, { skill, level, count: 1 });
    else {
      existing.count++;
      // Any confident mention outranks a tentative one.
      if (level === "core") existing.level = "core";
    }
  }

  return [...found.values()].sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill));
}

/** Normalise a list from a job board: known names are canonical, duplicates and unknowns dropped. */
export function normaliseSkillList(raw: readonly string[]): string[] {
  return [...new Set(raw.map(canonicalSkill).filter((skill) => skill !== null))];
}
