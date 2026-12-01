/** Who to ask for a referral, and where to reach them. */

export type Person = {
  fullName: string;
  /** Their role as their profile states it; "" when unknown. */
  title: string;
  /** Surrounding profile text, used for ranking only. Never stored. */
  about: string;
  linkedinUrl: string | null;
};

export type PeopleQuery = {
  company: string;
  roleKeywords: string[];
  location: string;
  limit: number;
};

export type PeopleFinder = {
  name: string;
  find(query: PeopleQuery): Promise<Person[]>;
};

export type EmailStatus = "verified" | "risky" | "invalid" | "unknown";

export type FoundEmail = { email: string | null; status: EmailStatus; source: string };

export type EmailFinder = {
  name: string;
  find(person: Person, domain: string): Promise<FoundEmail>;
  /** Checks an address somebody already has. */
  verify?(email: string): Promise<EmailStatus>;
  /** The website of a company known only by name; null unless the match is clear. */
  websiteOf?(company: string): Promise<string | null>;
};

/** The provider refused or failed. The message never contains a key or a URL. */
export class ProviderError extends Error {
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.retryable = retryable;
  }
}
