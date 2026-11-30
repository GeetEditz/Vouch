/** Experience a job asks for, read from its title or description. Nothing is inferred from "Senior". */

export type ExperienceRange = { min: number | null; max: number | null };

const NONE: ExperienceRange = { min: null, max: null };
const UNIT = String.raw`(?:years?|yrs?)\b`;
const NUMBER = String.raw`(\d{1,2}(?:\.\d)?)`;

const RANGE = new RegExp(`${NUMBER}\\s*(?:\\+)?\\s*(?:-|–|—|to)\\s*${NUMBER}\\s*\\+?\\s*${UNIT}`, "gi");
const AT_LEAST = new RegExp(
  `(?:(?:minimum|min\\.?|at ?least|over)\\s*(?:of\\s*)?${NUMBER}\\s*\\+?\\s*${UNIT}|${NUMBER}\\s*\\+\\s*${UNIT}|${NUMBER}\\s*${UNIT}\\s*(?:and above|or more|\\+))`,
  "gi",
);
/** "Experience: 3 years". A colon or dash is required, so prose about a company's history isn't read. */
const LABELLED = new RegExp(String.raw`\bexp(?:erience)?\.?\s*(?:required\s*)?[:–—-]\s*${NUMBER}\s*${UNIT}`, "gi");
const PLAIN = new RegExp(`${NUMBER}\\s*${UNIT}\\s*(?:of\\s+)?(?:[a-z/ -]{0,30}?)experience`, "gi");

/** "5 years ago", "2 year bond": a number of years that isn't experience. */
const NOT_EXPERIENCE = /^\W{0,3}(ago|old|bond|warranty|contract|anniversary|of (?:service|operations))/i;

type Candidate = ExperienceRange & { index: number; length: number };

function candidates(text: string): Candidate[] {
  const out: Candidate[] = [];
  const add = (match: RegExpExecArray, min: number, max: number | null) => {
    const after = text.slice(match.index + match[0].length);
    if (NOT_EXPERIENCE.test(after) || /\b(founded|established|since)\b[^.]{0,30}$/i.test(text.slice(0, match.index))) return;
    if (min > 40 || (max !== null && (max > 50 || max < min))) return;
    out.push({ min, max, index: match.index, length: match[0].length });
  };
  const overlaps = (index: number) => out.some((c) => index >= c.index && index < c.index + c.length);

  for (const m of text.matchAll(RANGE)) add(m, Number(m[1]), Number(m[2]));
  for (const m of text.matchAll(AT_LEAST)) {
    if (!overlaps(m.index)) add(m, Number(m[1] ?? m[2] ?? m[3]), null);
  }
  for (const m of text.matchAll(LABELLED)) {
    if (!overlaps(m.index)) add(m, Number(m[1]), null);
  }
  for (const m of text.matchAll(PLAIN)) {
    if (!overlaps(m.index)) add(m, Number(m[1]), null);
  }
  return out;
}

export function parseExperience(text: string): ExperienceRange {
  const found = candidates(text);
  if (!found.length) {
    return /\b(freshers?|no experience required|entry[\s-]level)\b/i.test(text) ? { min: 0, max: 1 } : NONE;
  }

  // With several figures, take the one closest to the word "experience".
  const anchors = [...text.matchAll(/experience|exp\b/gi)].map((m) => m.index);
  const distance = (c: Candidate) =>
    anchors.length ? Math.min(...anchors.map((a) => Math.abs(a - c.index))) : c.index;
  const best = found.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  return { min: best.min, max: best.max };
}

/** Roles open to people with no full-time experience. */
export function isFresherRole(range: ExperienceRange): boolean {
  return range.min === 0 || (range.min === null && range.max !== null && range.max <= 1);
}
