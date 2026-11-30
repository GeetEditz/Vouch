/** Finds employees through SerpApi's Google results for public LinkedIn profiles. */
import { list, obj, str } from "../sources/read.ts";
import { getJson } from "./request.ts";
import type { PeopleFinder, PeopleQuery, Person } from "./types.ts";

const FORMER = String.raw`\b(former(ly)?|previously|ex[- ])`;

const normal = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "Priya Iyer - Engineering Manager - Northwind | LinkedIn" */
export function parseResult(title: string, link: string, snippet: string, company: string): Person | null {
  if (!/^https?:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\//i.test(link)) return null;
  const parts = title
    .replace(/\s*[|·]\s*LinkedIn.*$/i, "")
    .split(/\s+[-–—|]\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const fullName = parts[0] ?? "";
  if (!fullName || fullName.length > 80 || /\d|@/.test(fullName)) return null;

  const rest = parts.slice(1);
  const role = rest.find((part) => normal(part) !== normal(company)) ?? "";
  const about = `${rest.join(" ")} ${snippet}`;
  // The company must be named, and not as somewhere they used to work.
  if (!normal(about).includes(normal(company))) return null;
  const left = new RegExp(`${FORMER}[^.]{0,40}${escape(company)}`, "i");
  if (new RegExp(FORMER, "i").test(title) || left.test(snippet)) return null;

  return {
    fullName,
    title: role.replace(/\s+at\s+.*$/i, "").slice(0, 120),
    about: about.slice(0, 500),
    linkedinUrl: link.split("?")[0]!,
  };
}

export function serpApiPeopleFinder(apiKey: string, doFetch: typeof fetch = fetch): PeopleFinder {
  return {
    name: "serpapi",
    async find({ company, roleKeywords, location, limit }: PeopleQuery) {
      const found = new Map<string, Person>();
      // One search per role, so each kind of contact has a chance to appear.
      for (const role of roleKeywords) {
        const url = new URL("https://serpapi.com/search.json");
        url.searchParams.set("engine", "google");
        url.searchParams.set(
          "q",
          `site:linkedin.com/in "${company.replace(/"/g, "")}" "${role.replace(/"/g, "")}" ${location}`.trim(),
        );
        url.searchParams.set("num", "10");
        url.searchParams.set("api_key", apiKey);
        const data = obj(await getJson("SerpApi", url, {}, doFetch));
        for (const item of list(data.organic_results)) {
          const result = obj(item);
          const person = parseResult(str(result.title), str(result.link), str(result.snippet), company);
          if (person && !found.has(normal(person.fullName))) found.set(normal(person.fullName), person);
        }
        if (found.size >= limit) break;
      }
      return [...found.values()].slice(0, limit);
    },
  };
}
