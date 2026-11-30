/** Public job boards. Adapters only read unauthenticated JSON APIs and public HTML. */

export type Provider =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "recruitee"
  | "keka"
  | "zoho"
  | "freshteam"
  | "instahyre"
  | "jsonld";

/** What an adapter returns, before normalisation. Absent means the board didn't say. */
export type RawJob = {
  externalId: string;
  title: string;
  company: string;
  companyDomain?: string;
  companySize?: number;
  locations: string[];
  remote?: boolean;
  employmentType?: string;
  /** Skill tags the board itself lists. */
  tags?: string[];
  /** Plain text. Omitted when this run didn't fetch it, so it isn't overwritten. */
  description?: string;
  salaryLabel?: string;
  salaryMinInr?: number;
  salaryMaxInr?: number;
  url: string;
  applyUrl?: string;
  postedAt?: string;
  expiresAt?: string;
};

export type Board = { board: string; region: string; companyName: string };

export type Http = {
  json(url: string): Promise<unknown>;
  text(url: string): Promise<string>;
};

export type FetchContext = {
  http: Http;
  /** Details already stored, so its detail page needn't be fetched again. */
  isKnown(externalId: string): boolean;
  /** Spend one detail fetch; false when this run's budget is gone. */
  takeDetail(): boolean;
  /** This result doesn't cover the whole board, so nothing may be closed for being absent. */
  markPartial(): void;
  /** The site refused partway through; wait this long (if it said) before coming back. */
  markThrottled?(retryAfterSeconds: number | null): void;
  /** For listings too long for one worker call: where to start and when to stop. */
  slice?: { offset: number; maxPages: number; next(offset: number): void };
};

export type Source = {
  provider: Provider;
  kind: "ats" | "aggregator";
  /** Whether one run sees every open job, which decides how fast to soft-close. */
  fullListing: boolean;
  fetch(board: Board, ctx: FetchContext): Promise<RawJob[]>;
};
