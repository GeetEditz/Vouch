import {
  ANYWHERE_PATTERNS,
  CITIES,
  FOREIGN_REMOTE_PATTERN,
  NEIGHBOURS,
  REGIONS,
  REMOTE_PATTERN,
} from "./data/cities.ts";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const BY_NAME = new Map(
  CITIES.flatMap(({ name, aliases }) =>
    [name.toLowerCase(), ...aliases].map((alias) => [alias, name] as [string, string]),
  ),
);

const NAMES = [...Object.keys(REGIONS), ...BY_NAME.keys()].sort((a, b) => b.length - a.length);
const CITY_PATTERN = new RegExp(`\\b(?:${NAMES.map(escape).join("|")})\\b`, "gi");

export type Locations = {
  cities: string[];
  /** null when the listing doesn't say. */
  remote: boolean | null;
  /** Open to anywhere in India. */
  anywhere: boolean;
  /** Remote only for people outside India. */
  foreignOnly: boolean;
};

/** Reads one or more location strings. Unknown places are left out rather than guessed. */
export function parseLocations(raw: readonly string[]): Locations {
  const text = raw.join(" | ");
  const cities: string[] = [];
  for (const match of text.matchAll(CITY_PATTERN)) {
    const key = match[0].toLowerCase();
    cities.push(...(REGIONS[key] ?? [BY_NAME.get(key)!]));
  }

  const anywhere = ANYWHERE_PATTERNS.some((pattern) => pattern.test(text));
  const hybrid = /\bhybrid\b/i.test(text);
  const onsite = /\b(on-?site|in[\s-]office|work from office|wfo)\b/i.test(text);
  const mentionsRemote = REMOTE_PATTERN.test(text);
  const remote = mentionsRemote && !hybrid ? true : hybrid || onsite ? false : null;
  const foreignOnly = remote === true && !/\bindia\b/i.test(text) && FOREIGN_REMOTE_PATTERN.test(text);

  return { cities: [...new Set(cities)], remote, anywhere, foreignOnly };
}

export function sameArea(a: string, b: string): boolean {
  return a === b || NEIGHBOURS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}
