/**
 * Words the rules didn't recognise, for improving the dictionaries. Only single
 * short terms ever leave here: no sentences, names, addresses or numbers.
 */
import { INDIAN_STATES } from "./data/cities.ts";
import { parseLocations } from "./locations.ts";
import { canonicalSkill } from "./skills.ts";

const MAX_WORDS = 3;
const MAX_TERMS = 20;

/** A plain term: letters, with the punctuation skill and place names use. */
const PLAIN = /^[a-z][a-z0-9+#.\- ]{1,39}$/;

export function cleanTerm(raw: string): string | null {
  const term = raw.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.\-\s]+$/, "");
  if (!PLAIN.test(term) || /\d{4}/.test(term) || term.split(" ").length > MAX_WORDS) return null;
  return term;
}

const unique = (terms: (string | null)[]) => [...new Set(terms.filter((t): t is string => t !== null))].slice(0, MAX_TERMS);

/** Skill entries the dictionary doesn't know. `exclude` holds words that must never be logged. */
export function unknownSkillTerms(entries: readonly string[], exclude: readonly string[] = []): string[] {
  const banned = new Set(exclude.flatMap((text) => text.toLowerCase().split(/\s+/)).filter((w) => w.length > 1));
  return unique(
    entries.map((entry) => {
      const term = cleanTerm(entry);
      if (!term || canonicalSkill(term) || term.split(" ").some((word) => banned.has(word))) return null;
      return term;
    }),
  );
}

const NOT_A_PLACE = /\b(india|remote|hybrid|onsite|on-site|office|anywhere|multiple|locations?|work from home|apac|global|emea|namer|amer|latam|europe|european|union|united|states|payments)\b/i;

/** Places in job listings that name no city or state we know. */
export function unknownLocationTerms(locations: readonly string[]): string[] {
  return unique(
    locations.map((location) => {
      const known = parseLocations([location]);
      if (known.cities.length || known.anywhere || known.foreignOnly) return null;
      if (NOT_A_PLACE.test(location) || INDIAN_STATES.test(location)) return null;
      return cleanTerm(location.split(/[,(|/]/)[0]!);
    }),
  );
}
