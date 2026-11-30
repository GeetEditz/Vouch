/**
 * RulesJobPageExtractor: JSON-LD, then OpenGraph and <h1>, then ask the user.
 * Cases: docs/rules/job-extractor-cases.md. Never throws.
 */
import { parseExperience } from "./experience.ts";
import { firstTagText, htmlToText, metaContent } from "./html.ts";
import { findJobPostings, toJobPosting, type JobPosting } from "./jsonld.ts";
import { parseSalaryInr } from "./salary.ts";
import { findSkills } from "./skills.ts";
import { stripTracking } from "./url-safety.ts";

export type ExtractedJob = JobPosting & { skills: string[]; sourceUrl: string };

export type Extraction = {
  status: "ok" | "needs_input";
  job: ExtractedJob;
  missing: ("title" | "company")[];
  matched: string[];
  note: string | null;
};

export const MAX_DESCRIPTION = 20_000;

/** Hosts that publish other companies' jobs, so their domain isn't the employer's. */
const BOARD_HOSTS = /(greenhouse\.io|lever\.co|ashbyhq\.com|recruitee\.com|keka\.com|zohorecruit\.|freshteam\.com|instahyre\.com|naukri\.com|linkedin\.com|indeed\.|wellfound\.com|glassdoor\.|foundit\.|shine\.com|hirist\.|cutshort\.io|workday|smartrecruiters\.com|breezy\.hr|bamboohr\.com)/i;
const GENERIC_HEADINGS = /^(careers?|jobs?|open positions?|openings?|join (us|our team)|we.?re hiring|current openings?|work with us|job details?)$/i;

function companyFromHost(url: URL): string {
  if (BOARD_HOSTS.test(url.hostname)) return "";
  const labels = url.hostname.replace(/^(www|careers?|jobs?)\./, "").split(".");
  const name = labels.length > 2 && labels.at(-2)!.length <= 3 ? labels.at(-3)! : labels.at(-2) ?? "";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function fromMeta(html: string, url: URL) {
  const og = metaContent(html, "og:title") || firstTagText(html, "title");
  const site = metaContent(html, "og:site_name");
  const siteName = site && !BOARD_HOSTS.test(site) && !/naukri|linkedin|indeed/i.test(site) ? site : "";
  let title = firstTagText(html, "h1");
  if (GENERIC_HEADINGS.test(title)) title = "";
  let company = "";
  const matched: string[] = [];

  const at = /^(.{3,90}?)\s+at\s+([A-Z0-9][^|–—-]{1,60}?)(?:\s*[|–—-].*)?$/.exec(og);
  if (at) {
    title ||= at[1]!.trim();
    company = at[2]!.trim();
    matched.push("title: “role at company”");
  } else {
    const parts = og.split(/\s*[|–—]\s*|\s+-\s+/).filter(Boolean);
    if (parts.length === 2) {
      const [a, b] = parts as [string, string];
      const known = siteName || companyFromHost(url);
      const companyFirst = known && a.toLowerCase().includes(known.toLowerCase());
      company = companyFirst ? a : b;
      const role = companyFirst ? b : a;
      if (!GENERIC_HEADINGS.test(role)) title ||= role;
      matched.push("title: split");
    } else if (!title && parts.length === 1 && !GENERIC_HEADINGS.test(parts[0]!)) title = parts[0]!;
  }
  if (GENERIC_HEADINGS.test(company)) company = "";
  company = siteName || company || companyFromHost(url);
  return { title, company, matched };
}

export function extractFromHtml(html: string, pageUrl: string): Extraction {
  const url = new URL(pageUrl);
  const sourceUrl = stripTracking(url);
  const matched: string[] = [];
  let note: string | null = null;

  const postings = findJobPostings(html).map((node) => toJobPosting(node, pageUrl));
  const sameUrl = postings.find((p) => p.url && stripTracking(new URL(p.url)) === sourceUrl);
  const posting = sameUrl ?? (postings.length === 1 ? postings[0] : undefined);
  if (postings.length > 1 && !posting) note = "This page lists several jobs. Paste a link to one job.";

  const meta = note ? { title: "", company: "", matched: [] } : fromMeta(html, url);
  if (posting) matched.push("schema.org JobPosting");
  else matched.push(...meta.matched);

  // A page with no posting and no job-like wording is probably not a job.
  const body = htmlToText(html);
  const looksLikeJob = Boolean(posting) || /\b(responsibilities|requirements|qualifications|apply (now|for)|job description|what you.?ll do|experience)\b/i.test(body);

  const title = posting?.title || (looksLikeJob ? meta.title : "");
  const company = posting?.company || meta.company;
  const description = (posting?.description || (looksLikeJob ? body : "")).slice(0, MAX_DESCRIPTION);
  const salary = posting?.salaryMinInr != null ? { min: posting.salaryMinInr, max: posting.salaryMaxInr } : parseSalaryInr(/(₹|inr|lpa|lakh)[^\n]{0,60}|[^\n]{0,40}\b(lpa|lakhs?)\b/i.exec(description)?.[0] ?? "");
  const companyDomain = posting?.companyDomain ?? (BOARD_HOSTS.test(url.hostname) ? null : url.hostname.replace(/^(www|careers?|jobs?)\./, ""));

  const job: ExtractedJob = {
    title: title.slice(0, 200),
    company: company.slice(0, 120),
    companyDomain,
    locations: posting?.locations ?? [],
    remote: posting?.remote ?? null,
    description,
    employmentType: posting?.employmentType ?? null,
    experience: posting?.experience ?? parseExperience(`${title}\n${description}`),
    salaryMinInr: salary.min,
    salaryMaxInr: salary.max,
    postedAt: posting?.postedAt ?? null,
    expiresAt: posting?.expiresAt ?? null,
    url: posting?.url ?? sourceUrl,
    sourceUrl,
    skills: findSkills(`${title}\n${description}`).map((s) => s.skill).slice(0, 30),
  };

  const missing: Extraction["missing"] = [];
  if (!job.title) missing.push("title");
  if (!job.company) missing.push("company");
  if (body.length < 200 && !posting) note ??= "This page needs a browser to display. Fill in the details yourself.";
  else if (!looksLikeJob) note ??= "This doesn’t look like a job page.";

  const ok = !missing.length && looksLikeJob && !note;
  return { status: ok ? "ok" : "needs_input", job, missing, matched, note };
}
