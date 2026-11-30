/** Boards read from public HTML, and the Instahyre listing aggregator. */
import { htmlToText, inputValue, links } from "../../../../lib/rules/html.ts";
import { findJobPostings, toJobPosting } from "../../../../lib/rules/jsonld.ts";
import { HttpError } from "../ingest/http.ts";
import { date, expectList, httpUrl, list, num, obj, ShapeError, str } from "./read.ts";
import type { Board, FetchContext, RawJob, Source } from "./types.ts";

const MAX_PAGES = 30;

function fromPosting(html: string, url: string, fallback: Partial<RawJob>): Partial<RawJob> {
  const node = findJobPostings(html)[0];
  if (!node) return fallback;
  const posting = toJobPosting(node, url);
  return {
    ...fallback,
    title: posting.title || fallback.title,
    company: posting.company || fallback.company,
    companyDomain: posting.companyDomain ?? undefined,
    locations: posting.locations.length ? posting.locations : fallback.locations,
    remote: posting.remote ?? fallback.remote,
    description: posting.description || undefined,
    employmentType: posting.employmentType ?? undefined,
    salaryMinInr: posting.salaryMinInr ?? undefined,
    salaryMaxInr: posting.salaryMaxInr ?? undefined,
    postedAt: posting.postedAt ?? fallback.postedAt,
    expiresAt: posting.expiresAt ?? undefined,
  };
}

/** Zoho Recruit embeds the whole list as JSON in a hidden input. */
async function zoho(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const page = `https://${board.board}/jobs/Careers`;
  const embedded = inputValue(await ctx.http.text(page), "jobs");
  if (embedded === null) throw new ShapeError("zoho: no job list on the page");
  const items = expectList(JSON.parse(embedded), "zoho jobs");

  const jobs: RawJob[] = [];
  for (const item of items) {
    const job = obj(item);
    const id = str(job.id);
    const title = str(job.Posting_Title) || str(job.Job_Opening_Name);
    if (!id || !title) {
      ctx.markPartial();
      continue;
    }
    const url = `${page}/${encodeURIComponent(id)}`;
    const externalId = `${board.board}:${id}`;
    let entry: RawJob = {
      externalId,
      title,
      company: board.companyName || board.board.split(".")[0]!,
      locations: [[str(job.City), str(job.State), str(job.Country)].filter(Boolean).join(", ")].filter(Boolean),
      remote: job.Remote_Job === true ? true : undefined,
      employmentType: str(job.Job_Type) || undefined,
      url,
      postedAt: date(job.Date_Opened),
    };
    // Details only for jobs we haven't stored.
    if (!ctx.isKnown(externalId) && ctx.takeDetail()) {
      try {
        const html = await ctx.http.text(url);
        entry = { ...entry, ...fromPosting(html, url, entry), externalId, url };
        entry.description ??= htmlToText(str(job.Job_Description)) || undefined;
      } catch {
        // Keep the listing; the description can come on a later run.
      }
    }
    jobs.push(entry);
  }
  return jobs;
}

/** Freshteam lists links page by page; details are JSON-LD. */
async function freshteam(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const base = `https://${board.board}.freshteam.com`;
  const found = new Map<string, string>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (page === MAX_PAGES) ctx.markPartial();
    const html = await ctx.http.text(`${base}/jobs?page=${page}`);
    const before = found.size;
    for (const href of links(html)) {
      const match = /\/jobs\/([A-Za-z0-9_-]{6,})(\/[^?#]*)?/.exec(href);
      if (match) found.set(match[1]!, httpUrl(href, base));
    }
    if (found.size === before) break;
  }

  const jobs: RawJob[] = [];
  for (const [id, url] of found) {
    const externalId = `${board.board}:${id}`;
    const slug = decodeURIComponent(url.split("/").at(-1) ?? "").replace(/-/g, " ").trim();
    const company = board.companyName || board.board;
    const seenOnly: RawJob = { externalId, title: "", company, locations: [], url };
    if (ctx.isKnown(externalId) || !ctx.takeDetail()) {
      jobs.push(seenOnly);
      continue;
    }
    try {
      const detail = fromPosting(await ctx.http.text(url), url, { title: slug, company, locations: [] });
      jobs.push({ locations: [], ...detail, externalId, url, title: detail.title ?? "", company: detail.company ?? company });
    } catch {
      // One unreadable detail page doesn't fail the board.
      jobs.push(seenOnly);
    }
  }
  return jobs;
}

const PAGE_SIZE = 35;
const MAX_OFFSET = 10_000;

/** Instahyre: listing only. Boards are the company-size buckets "1", "2" and "3". */
async function instahyre(board: Board, ctx: FetchContext): Promise<RawJob[]> {
  const jobs: RawJob[] = [];
  const start = ctx.slice?.offset ?? 0;
  let pages = 0;
  for (let offset = start; offset + PAGE_SIZE <= MAX_OFFSET; offset += PAGE_SIZE) {
    if (ctx.slice && pages++ >= ctx.slice.maxPages) {
      ctx.slice.next(offset);
      break;
    }
    let response: unknown;
    try {
      response = await ctx.http.json(`https://www.instahyre.com/api/v1/job_search?company_size=${encodeURIComponent(board.board)}&limit=${PAGE_SIZE}&offset=${offset}`);
    } catch (error) {
      // Refused partway: keep what was read, and close nothing on the strength of it.
      if (!jobs.length) throw error;
      if (error instanceof HttpError && error.status === 429) ctx.markThrottled?.(error.retryAfterSeconds);
      ctx.markPartial();
      break;
    }
    const data = obj(response);
    const objects = expectList(data.objects, "instahyre objects");
    for (const item of objects) {
      const job = obj(item);
      const employer = obj(job.employer);
      const id = str(job.id);
      const title = str(job.title) || str(job.candidate_title);
      const url = httpUrl(job.public_url);
      if (!id || !title || !url) continue;
      jobs.push({
        externalId: id,
        title,
        company: str(employer.company_name),
        companySize: num(employer.employee_count),
        locations: (typeof job.locations === "string" ? job.locations.split(",") : list(job.locations).map(str)).map((l) => l.trim()).filter(Boolean),
        tags: list(job.keywords).map(str),
        url,
      });
    }
    const total = num(obj(data.meta).total_count) ?? 0;
    if (!objects.length || offset + PAGE_SIZE >= total) break;
  }
  return jobs;
}

export const zohoSource: Source = { provider: "zoho", kind: "ats", fullListing: true, fetch: zoho };
export const freshteamSource: Source = { provider: "freshteam", kind: "ats", fullListing: true, fetch: freshteam };
export const instahyreSource: Source = { provider: "instahyre", kind: "aggregator", fullListing: false, fetch: instahyre };
