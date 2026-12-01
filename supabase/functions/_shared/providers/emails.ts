/**
 * Finds and checks work addresses. Only "verified" is ever emailed; a guessed
 * pattern stays "unknown".
 */
import { obj, str } from "../sources/read.ts";
import { getJson } from "./request.ts";
import type { EmailFinder, EmailStatus, FoundEmail, Person } from "./types.ts";

const HONORIFIC = /^(dr|mr|mrs|ms|prof|er)\.?\s+/i;

/** First and last name as an address would spell them; null when we only have initials. */
export function nameParts(fullName: string): { first: string; last: string } | null {
  const words = fullName
    .replace(HONORIFIC, "")
    .replace(/[,(].*$/, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[\s.]+/)
    .map((word) => word.replace(/[^a-z]/g, ""))
    .filter(Boolean);
  if (words.length < 2) return null;
  const first = words[0]!;
  const last = words.at(-1)!;
  return first.length > 1 && last.length > 1 ? { first, last } : null;
}

/** Fills a Hunter-style pattern such as "{first}.{last}" or "{f}{last}". */
export function fromPattern(pattern: string, fullName: string, domain: string): string | null {
  const name = nameParts(fullName);
  if (!name || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return null;
  const local = pattern
    .replace(/\{first\}/g, name.first)
    .replace(/\{last\}/g, name.last)
    .replace(/\{f\}/g, name.first[0]!)
    .replace(/\{l\}/g, name.last[0]!);
  return /^[a-z0-9]+([._-][a-z0-9]+)*$/.test(local) ? `${local}@${domain}` : null;
}

export function statusFrom(verdict: string): EmailStatus {
  if (verdict === "valid") return "verified";
  // A server that accepts anything proves nothing about this address.
  if (verdict === "accept_all" || verdict === "webmail") return "risky";
  if (verdict === "invalid" || verdict === "disposable") return "invalid";
  return "unknown";
}

/** Words that don't tell two companies apart. */
const LEGAL = /\b(pvt|private|ltd|limited|inc|llc|llp|plc|gmbh|corp|corporation|technologies|technology|solutions|labs|software|india)\b/g;
const squash = (name: string) => name.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(LEGAL, " ").replace(/ +/g, "");

/** Is the answer about the company we asked for? A wrong website means writing to strangers. */
export function sameCompany(asked: string, organisation: string, domain: string): boolean {
  const wanted = squash(asked);
  if (wanted.length < 3) return false;
  const label = domain.split(".")[0]!.replace(/[^a-z0-9]/g, "");
  return squash(organisation) === wanted || label === wanted || label === asked.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function hunterEmailFinder(apiKey: string, doFetch: typeof fetch = fetch): EmailFinder {
  const patterns = new Map<string, string>();
  const call = async (path: string, params: Record<string, string>) => {
    const url = new URL(`https://api.hunter.io/v2/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    return obj(obj(await getJson("Hunter", url, { "X-API-KEY": apiKey }, doFetch)).data);
  };

  /** Used only when the finder has no answer; the result is never sent to. */
  async function guess(person: Person, domain: string): Promise<FoundEmail> {
    if (!patterns.has(domain)) patterns.set(domain, str((await call("domain-search", { domain, limit: "1" })).pattern));
    const pattern = patterns.get(domain);
    const email = pattern ? fromPattern(pattern, person.fullName, domain) : null;
    return { email, status: "unknown", source: "pattern" };
  }

  return {
    name: "hunter",
    async websiteOf(company) {
      const data = await call("domain-search", { company, limit: "1" });
      const domain = str(data.domain).toLowerCase();
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain) || !sameCompany(company, str(data.organization), domain)) return null;
      // The same answer carries the address pattern, so it isn't paid for twice.
      patterns.set(domain, str(data.pattern));
      return domain;
    },
    async verify(email) {
      return statusFrom(str((await call("email-verifier", { email })).status));
    },
    async find(person, domain) {
      const name = nameParts(person.fullName);
      if (!name) return { email: null, status: "unknown", source: "hunter" };
      const found = await call("email-finder", { domain, first_name: name.first, last_name: name.last });
      const email = str(found.email).toLowerCase();
      if (!email) return guess(person, domain);
      // Always confirm: a found address is not a checked one.
      const checked = await call("email-verifier", { email });
      return { email, status: statusFrom(str(checked.status)), source: "hunter" };
    },
  };
}
