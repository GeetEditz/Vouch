/**
 * Date ranges in a resume, as half-open month intervals [start, end) where a month
 * is `year * 12 + monthIndex`. Cases D1–D19 in docs/rules/resume-parser-cases.md.
 */

export type Interval = { start: number; end: number; text: string };

const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const DATE = [
  String.raw`(?:\d{1,2}[/.])?(?:0?[1-9]|1[0-2])[/.](?:19|20)\d{2}`, // 01/2022, 03/04/2022
  String.raw`(?:19|20)\d{2}[/.](?:0?[1-9]|1[0-2])`, // 2022/06
  `${MONTH}\\.?\\s*(?:[-'’]\\s*)?(?:(?:19|20)\\d{2}|\\d{2})`, // Jan 2022, Jan'22
  String.raw`(?:19|20)\d{2}`,
].join("|");
const NOW_WORD = String.raw`present|current(?:ly)?|till\s+(?:date|now)|to\s+date|now|ongoing|today`;
// "till" separates two dates, but "till date" is an end in itself.
const SEPARATOR = String.raw`\s*(?:-|–|—|\bto\b|\buntil\b|\btill\b(?!\s+(?:date|now)))\s*`;

const RANGE = new RegExp(`\\b(${DATE})(?:${SEPARATOR}|\\s+(?=till\\s+(?:date|now)))(${NOW_WORD}|${DATE})\\b`, "gi");
const SINCE = new RegExp(`\\b(?:since|from)\\s+(${DATE})\\b(?!${SEPARATOR}(?:${NOW_WORD}|${DATE}))`, "gi");
const IS_NOW = new RegExp(`^(?:${NOW_WORD})$`, "i");

type Point = { month: number; yearOnly: boolean };

function point(raw: string): Point | null {
  const text = raw.toLowerCase().trim();
  const year = (value: string) => (value.length === 2 ? 2000 + Number(value) : Number(value));

  let match = /^(?:\d{1,2}[/.])??(\d{1,2})[/.]((?:19|20)\d{2})$/.exec(text);
  // With a day present (03/04/2022) the first part is read as the month.
  const dayForm = /^(\d{1,2})[/.]\d{1,2}[/.]((?:19|20)\d{2})$/.exec(text);
  if (dayForm) match = dayForm;
  if (match) return { month: year(match[2]!) * 12 + Number(match[1]) - 1, yearOnly: false };

  match = /^((?:19|20)\d{2})[/.](\d{1,2})$/.exec(text);
  if (match) return { month: year(match[1]!) * 12 + Number(match[2]) - 1, yearOnly: false };

  match = /^([a-z]+)\.?\s*(?:[-'’]\s*)?(\d{2}|\d{4})$/.exec(text);
  if (match) {
    const index = MONTH_NAMES.indexOf(match[1]!.slice(0, 3));
    return index < 0 ? null : { month: year(match[2]!) * 12 + index, yearOnly: false };
  }

  // A bare year counts from its middle, so "2021–2023" is two years, not three.
  match = /^((?:19|20)\d{2})$/.exec(text);
  return match ? { month: year(match[1]!) * 12 + 6, yearOnly: true } : null;
}

export function parseDateRanges(text: string, now: Date): { ranges: Interval[]; rejected: string[] } {
  const current = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const ranges: Interval[] = [];
  const rejected: string[] = [];

  const add = (from: Point | null, to: Point | "now" | null, source: string) => {
    if (!from || !to) return;
    const start = from.month;
    const end = to === "now" ? current + 1 : to.yearOnly && from.yearOnly ? to.month : to.month + 1;
    const lastAllowed = (now.getUTCFullYear() + 2) * 12;
    if (start < 1980 * 12 || start > current || end <= start || end > lastAllowed) {
      rejected.push(source);
      return;
    }
    ranges.push({ start, end: Math.min(end, current + 1), text: source });
  };

  for (const m of text.matchAll(RANGE)) {
    add(point(m[1]!), IS_NOW.test(m[2]!.trim()) ? "now" : point(m[2]!), m[0]);
  }
  for (const m of text.matchAll(SINCE)) add(point(m[1]!), "now", m[0]);
  return { ranges, rejected };
}

/** Months covered, counting overlaps once and leaving gaps out. */
export function mergedMonths(ranges: readonly Interval[]): number {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  let total = 0;
  let covered = -Infinity;
  for (const { start, end } of sorted) {
    total += Math.max(0, end - Math.max(start, covered));
    covered = Math.max(covered, end);
  }
  return total;
}

export const yearsFromMonths = (months: number) => Math.round((months / 12) * 10) / 10;

/** "3.5+ years of experience" in a summary, for resumes without date ranges. */
export function statedYears(text: string): number | null {
  const match = /(\d{1,2}(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?![a-z])(?:\s+of)?(?:\s+[a-z/-]+){0,3}?\s+experience|experience\s*(?:of|:)?\s*(\d{1,2}(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?![a-z])/i.exec(text);
  if (!match) return null;
  const value = Number(match[1] ?? match[2]);
  return value <= 45 ? value : null;
}
