/** ATS platforms that publish a company's whole job list as JSON. */
import { htmlToText } from "../../../../lib/rules/html.ts";
import { isRelevantLocation, isTechRole } from "./normalise.ts";
import { date, expectList, httpUrl, list, num, obj, ShapeError, str, type Obj } from "./read.ts";
import type { Board, FetchContext, RawJob, Source } from "./types.ts";

const enc = encodeURIComponent;
const compact = (values: string[]) => [...new Set(values.filter(Boolean))];
/** Some APIs give a state or town and put the country in its own field. */
const india = (code: unknown) => (str(code).toUpperCase() === "IN" ? "India" : "");
/** Ids that are only unique within a board are prefixed with it. */
const scoped = (board: Board, id: string) => `${board.board}:${id}`;
/**
 * Drops unusable items. A dropped item makes the crawl partial, and a board whose
 * every item is unusable has changed shape, so neither can close jobs by mistake.
 */
function valid(jobs: RawJob[], ctx: FetchContext): RawJob[] {
  const kept = jobs.filter((job) => job.title && job.url && job.externalId && !job.externalId.endsWith(":"));
  if (kept.length < jobs.length) ctx.markPartial();
  if (jobs.length && !kept.length) throw new ShapeError(`listed ${jobs.length} jobs but none were usable`);
  return kept;
}

export const greenhouseUrl = (board: string, id?: string) =>
  `https://boards-api.greenhouse.io/v1/boards/${enc(board)}/jobs${id ? `/${enc(id)}` : "?content=false"}`;

function greenhouseJob(job: Obj, board: Board): RawJob {
  const content = str(job.content);
  return {
    externalId: str(job.id),
    title: str(job.title),
    company: str(job.company_name) || board.companyName,
    locations: compact([str(obj(job.location).name), ...list(job.offices).map((o) => str(obj(o).name))]),
    description: content ? htmlToText(content) : undefined,
    url: httpUrl(job.absolute_url),
    postedAt: date(job.first_published) ?? date(job.updated_at),
    expiresAt: date(job.application_deadline),
  };
}

async function greenhouse(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const data = obj(await ctx.http.json(greenhouseUrl(board.board)));
  const jobs = valid(expectList(data.jobs, "greenhouse jobs").map((item) => greenhouseJob(obj(item), board)), ctx);

  for (const [index, job] of jobs.entries()) {
    // Only jobs we would keep are worth a request.
    if (ctx.isKnown(job.externalId) || !isTechRole(job.title, []) || !isRelevantLocation(job.locations, null)) continue;
    if (!ctx.takeDetail()) break;
    try {
      const detail = greenhouseJob(obj(await ctx.http.json(greenhouseUrl(board.board, job.externalId))), board);
      jobs[index] = { ...job, description: detail.description, expiresAt: detail.expiresAt ?? job.expiresAt, locations: detail.locations.length ? detail.locations : job.locations };
    } catch {
      // Listed without details; a later crawl will try again.
    }
  }
  return jobs;
}

export const leverUrl = (board: Board, id?: string) =>
  `https://${board.region === "eu" ? "api.eu.lever.co" : "api.lever.co"}/v0/postings/${enc(board.board)}${id ? `/${enc(id)}` : ""}?mode=json`;

async function lever(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const data = await ctx.http.json(leverUrl(board));
  return valid(
    expectList(data, "lever postings").map((item) => {
      const job = obj(item);
      const categories = obj(job.categories);
      const sections = list(job.lists).map((s) => `${str(obj(s).text)}\n${htmlToText(str(obj(s).content))}`);
      const salary = obj(job.salaryRange);
      const inr = str(salary.currency).toUpperCase() === "INR" && /year/i.test(str(salary.interval));
      return {
        externalId: str(job.id),
        title: str(job.text),
        company: board.companyName,
        locations: compact([str(categories.location), ...list(categories.allLocations).map(str), india(job.country)]),
        remote: str(job.workplaceType).toLowerCase() === "remote" ? true : undefined,
        employmentType: str(categories.commitment) || undefined,
        description: [str(job.descriptionPlain), ...sections, str(job.additionalPlain)].filter(Boolean).join("\n\n"),
        salaryMinInr: inr ? num(salary.min) : undefined,
        salaryMaxInr: inr ? num(salary.max) : undefined,
        url: httpUrl(job.hostedUrl),
        applyUrl: httpUrl(job.applyUrl) || undefined,
        postedAt: date(job.createdAt),
      };
    }),
    ctx,
  );
}

async function ashby(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const data = obj(await ctx.http.json(`https://api.ashbyhq.com/posting-api/job-board/${enc(board.board)}?includeCompensation=true`));
  return valid(
    expectList(data.jobs, "ashby jobs")
      .map(obj)
      .filter((job) => job.isListed !== false)
      .map((job) => ({
        externalId: str(job.id) || str(job.jobUrl),
        title: str(job.title),
        company: board.companyName,
        locations: compact([str(job.location), ...list(job.secondaryLocations).map((l) => str(obj(l).location))]),
        remote: job.isRemote === true ? true : undefined,
        employmentType: str(job.employmentType) || undefined,
        description: str(job.descriptionPlain) || htmlToText(str(job.descriptionHtml)),
        salaryLabel: str(obj(job.compensation).compensationTierSummary) || undefined,
        url: httpUrl(job.jobUrl),
        applyUrl: httpUrl(job.applyUrl) || undefined,
        postedAt: date(job.publishedAt),
      })),
    ctx,
  );
}

async function recruitee(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const data = obj(await ctx.http.json(`https://${board.board}.recruitee.com/api/offers/`));
  return valid(
    expectList(data.offers, "recruitee offers")
      .map(obj)
      .filter((job) => !str(job.status) || str(job.status) === "published")
      .map((job) => ({
        externalId: scoped(board, str(job.id)),
        title: str(job.title),
        company: str(job.company_name) || board.companyName,
        locations: compact([str(job.location), [str(job.city), str(job.country)].filter(Boolean).join(", "), india(job.country_code)]),
        remote: job.remote === true ? true : undefined,
        employmentType: str(job.employment_type_code) || undefined,
        tags: list(job.tags).map(str),
        description: htmlToText(`${str(job.description)}\n${str(job.requirements)}`),
        url: httpUrl(job.careers_url),
        applyUrl: httpUrl(job.careers_apply_url) || undefined,
        postedAt: date(job.published_at) ?? date(job.created_at),
        expiresAt: date(job.close_at),
      })),
    ctx,
  );
}

async function keka(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const { http } = ctx;
  const base = `https://${board.board}.keka.com/careers`;
  const data = await http.json(`${base}/api/jobs/default/active`);
  let company = board.companyName;
  if (!company) {
    // Best effort: the board still imports if this call fails.
    try {
      const info = obj(await http.json(`${base}/api/organization/default/careerportalinfo`));
      company = str(info.organizationName) || str(info.name) || str(info.companyName);
    } catch {
      company = "";
    }
  }
  return valid(
    expectList(data, "keka jobs").map((item) => {
      const job = obj(item);
      return {
        externalId: scoped(board, str(job.id)),
        title: str(job.title),
        company: company || board.board,
        locations: compact(list(job.jobLocations).map((l) => str(obj(l).city) || str(obj(l).name))),
        description: htmlToText(str(job.description)),
        tags: str(job.experience) ? [] : undefined,
        salaryLabel: str(job.salaryRange) || undefined,
        url: str(job.id) ? `${base}/jobdetails/${enc(str(job.id))}` : "",
        postedAt: date(job.publishedOn) ?? date(job.createdOn),
      };
    }),
    ctx,
  );
}

export const greenhouseSource: Source = { provider: "greenhouse", kind: "ats", fullListing: true, fetch: greenhouse };
export const leverSource: Source = { provider: "lever", kind: "ats", fullListing: true, fetch: lever };
export const ashbySource: Source = { provider: "ashby", kind: "ats", fullListing: true, fetch: ashby };
export const recruiteeSource: Source = { provider: "recruitee", kind: "ats", fullListing: true, fetch: recruitee };
export const kekaSource: Source = { provider: "keka", kind: "ats", fullListing: true, fetch: keka };
