import { CITIES } from "./data/cities.ts";
import { GENERIC_TITLES, NON_ENGINEERING, TITLE_GROUPS, TITLE_NOISE, NOT_DEVELOPMENT } from "./data/titles.ts";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (haystack: string, phrase: string) =>
  new RegExp(`(?<![a-z0-9])${escape(phrase)}(?![a-z0-9])`).test(haystack);

const PLACES = new Set(
  CITIES.flatMap((c) => [c.name.toLowerCase(), ...c.aliases]).concat("remote", "india", "hybrid"),
);

/** Strips hype, job codes and trailing locations, leaving the role. */
export function cleanTitle(raw: string): string {
  let title = raw;
  for (const noise of TITLE_NOISE) title = title.replace(noise, " ");
  const parts = title
    .split(/\s*(?:\||–|—| - |,|@)\s*/)
    .map((part) => part.replace(/\s+/g, " ").trim().replace(/^[:\-\s]+|[:\-\s]+$/g, ""))
    .filter((part) => part && !PLACES.has(part.toLowerCase()));
  return (parts.join(" ") || raw).replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
}

export function titleGroups(title: string): string[] {
  const text = title.toLowerCase();
  return TITLE_GROUPS.filter((g) => g.phrases.some((p) => has(text, p))).map((g) => g.name);
}

export function isGenericTitle(title: string): boolean {
  const text = title.toLowerCase();
  return !titleGroups(title).length && GENERIC_TITLES.some((p) => has(text, p));
}

export function isNonEngineering(title: string): boolean {
  const text = title.toLowerCase();
  return NON_ENGINEERING.some((p) => text.includes(p));
}

const WORDS_IGNORED = new Set(["senior", "sr", "junior", "jr", "lead", "i", "ii", "iii", "iv", "1", "2", "3", "the", "a", "and", "of"]);

export function titleTokens(title: string): string[] {
  return title
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((word) => word && !WORDS_IGNORED.has(word));
}

export type TitleFit = { points: number; label: string | null };

/** How well a job title fits any of the target roles, out of 25. */
/** A software role against a general target such as "Software Engineer". */
const GENERIC_FIT = 22;
export const GENERAL_FIT_LABEL = "software roles";

export function titleFit(jobTitle: string, targets: readonly string[]): TitleFit {
  if (isNonEngineering(jobTitle)) return { points: 0, label: null };
  // A test or support title is another kind of work, unless it's what was asked for.
  const other = NOT_DEVELOPMENT.exec(jobTitle)?.[0]?.toLowerCase();
  if (other && targets.length && !targets.some((t) => t.toLowerCase().includes(other))) return { points: 0, label: null };
  if (!targets.length) return { points: 12, label: null };

  const job = cleanTitle(jobTitle);
  const jobGroups = titleGroups(job);
  let best: TitleFit = { points: 0, label: null };
  const take = (points: number, label: string) => {
    if (points > best.points) best = { points, label };
  };

  for (const target of targets) {
    const targetGroups = titleGroups(target);
    // The role family reads better in the reason than a repeat of the target.
    const shared = jobGroups.find((g) => targetGroups.includes(g));
    if (shared) take(25, shared);
    if (titleTokens(job).join(" ") === titleTokens(target).join(" ")) take(25, target);

    // A different, specific speciality is a miss even if both say "developer".
    if (shared || (jobGroups.length && targetGroups.length)) continue;

    // A generic target only reaches titles that are software roles at all.
    const softwareRole = jobGroups.length > 0 || /\b(developer|engineer|sde|programmer)\b/i.test(job);
    if (isGenericTitle(job) || (isGenericTitle(target) && softwareRole)) take(GENERIC_FIT, GENERAL_FIT_LABEL);
    else {
      const wanted = titleTokens(target).filter((w) => !["engineer", "developer"].includes(w));
      const present = new Set(titleTokens(job));
      const hits = wanted.filter((w) => present.has(w)).length;
      if (hits) take(Math.round((25 * hits) / wanted.length), target);
    }
  }
  return best;
}
