/** Chooses providers from the environment. No key and no explicit mock means none. */
import { hunterEmailFinder } from "./emails.ts";
import { mockEmailFinder, mockPeopleFinder } from "./mock.ts";
import { searchApiPeopleFinder, serpApiPeopleFinder } from "./people.ts";
import type { EmailFinder, PeopleFinder } from "./types.ts";

export type Providers = { people: PeopleFinder; emails: EmailFinder };

export function providersFrom(env: (name: string) => string | undefined): Providers | null {
  // Switched on only for local development and tests. Never set this in production.
  const mock = env("ALLOW_MOCK_PROVIDERS") === "true" && env("VERCEL_ENV") !== "production";
  const serp = env("SERPAPI_API_KEY");
  const searchApi = env("SEARCHAPI_API_KEY");
  const hunter = env("HUNTER_API_KEY");
  const people = serp
    ? serpApiPeopleFinder(serp)
    : searchApi
      ? searchApiPeopleFinder(searchApi)
      : mock
        ? mockPeopleFinder
        : null;
  const emails = hunter ? hunterEmailFinder(hunter) : mock ? mockEmailFinder : null;
  // A real finder paired with made-up addresses would put real names on fake mail.
  if (!people || !emails || (people.name === "mock") !== (emails.name === "mock")) return null;
  return { people, emails };
}
