/**
 * Who to ask, best first: people from the user's college, then teammates, then
 * engineering managers, then recruiters, mixing the kinds.
 */
import { titleGroups } from "../../../../lib/rules/titles.ts";
import type { Person } from "./types.ts";

export type Kind = "alumni" | "peer" | "manager" | "recruiter" | "other";
export type Ranked = { person: Person; rank: number; kind: Kind; reason: string };

const ORDER: Kind[] = ["alumni", "peer", "manager", "recruiter", "other"];
const RECRUITER = /\b(recruit(er|ing|ment)?|talent|human resources|\bhr\b|people (partner|operations))\b/i;
const MANAGER = /\b(manager|head|director|lead|vp)\b/i;
const ENGINEERING = /\b(engineer(ing)?|developer|software|technology|technical|tech|sde|data|platform)\b/i;

const normal = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function classify(person: Person, jobTitle: string, schools: readonly string[]): { kind: Kind; reason: string } {
  const text = normal(`${person.title} ${person.about}`);
  const school = schools.find((s) => normal(s).length >= 4 && text.includes(normal(s)));
  if (school) return { kind: "alumni", reason: `Studied at ${school}` };
  if (RECRUITER.test(person.title)) return { kind: "recruiter", reason: "Recruits for the company" };
  if (MANAGER.test(person.title)) {
    return ENGINEERING.test(person.title)
      ? { kind: "manager", reason: "Leads an engineering team" }
      : { kind: "other", reason: "Works there" };
  }
  const shared = titleGroups(person.title).some((group) => titleGroups(jobTitle).includes(group));
  if (shared || ENGINEERING.test(person.title)) return { kind: "peer", reason: "Works in a similar role" };
  return { kind: "other", reason: "Works there" };
}

export function rankPeople(
  people: readonly Person[],
  options: { jobTitle: string; schools: readonly string[]; excludeName?: string },
): Ranked[] {
  const seen = new Set(options.excludeName ? [normal(options.excludeName)] : []);
  const byKind = new Map<Kind, { person: Person; reason: string }[]>();
  for (const person of people) {
    const key = normal(person.fullName);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const { kind, reason } = classify(person, options.jobTitle, options.schools);
    byKind.set(kind, [...(byKind.get(kind) ?? []), { person, reason }]);
  }

  // Take the best of each kind in turn, so four contacts aren't four recruiters.
  const ranked: Ranked[] = [];
  for (let round = 0; ranked.length < seen.size; round++) {
    let added = false;
    for (const kind of ORDER) {
      const next = byKind.get(kind)?.[round];
      if (!next) continue;
      ranked.push({ person: next.person, reason: next.reason, kind, rank: ranked.length + 1 });
      added = true;
    }
    if (!added) break;
  }
  return ranked;
}
