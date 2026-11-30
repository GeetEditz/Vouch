/**
 * Reads a pasted job link (cases A1–A7, then the page rules): the board's own API
 * when we know the board, otherwise the page itself.
 */
import { extractFromHtml } from "../rules/extractor.ts";
import { assertPublicUrl, stripTracking } from "../rules/url-safety.ts";
import { greenhouseUrl, leverUrl } from "../../supabase/functions/_shared/sources/ats.ts";
import { SOURCES } from "../../supabase/functions/_shared/sources/index.ts";
import { obj, str } from "../../supabase/functions/_shared/sources/read.ts";
import type { Http, RawJob } from "../../supabase/functions/_shared/sources/types.ts";
import { parseAtsLink, type AtsLink } from "./ats-link.ts";
import type { PageResult } from "./fetch-page.ts";

export type LinkRead = {
  /** needs_input: the user fills the gaps. rejected: we won't use this link. */
  status: "ok" | "needs_input" | "rejected";
  url: string;
  title: string;
  company: string;
  location: string;
  description: string;
  note: string | null;
};

export type LinkDeps = { http: Http; page(url: string): Promise<PageResult> };

const samePath = (a: string, b: string) => {
  try {
    return new URL(a).pathname.replace(/\/$/, "") === new URL(b).pathname.replace(/\/$/, "");
  } catch {
    return false;
  }
};

async function fromBoard(link: AtsLink, url: string, deps: LinkDeps): Promise<RawJob | null> {
  const board = { board: link.board, region: link.region, companyName: link.board };
  let known = true;
  const listing = () =>
    SOURCES[link.provider]!.fetch(board, {
      http: deps.http,
      isKnown: () => known,
      takeDetail: () => false,
      markPartial: () => undefined,
    });

  // Greenhouse and Lever answer for one job.
  if (link.externalId && (link.provider === "greenhouse" || link.provider === "lever")) {
    const data = obj(
      await deps.http.json(
        link.provider === "greenhouse" ? greenhouseUrl(link.board, link.externalId) : leverUrl(board, link.externalId),
      ),
    );
    if (str(data.id) !== link.externalId) return null;
    // Reuse the adapter's mapping by giving it a one-job listing.
    const wrapped = link.provider === "greenhouse" ? { jobs: [data] } : [data];
    const only = await SOURCES[link.provider]!.fetch(board, {
      http: { json: async () => wrapped, text: async () => "" },
      isKnown: () => true,
      takeDetail: () => false,
      markPartial: () => undefined,
    });
    return only[0] ?? null;
  }

  known = link.provider !== "freshteam" && link.provider !== "zoho";
  const jobs = await listing();
  return jobs.find((job) => job.externalId === link.externalId || samePath(job.url, url)) ?? null;
}

export async function readJobLink(raw: string, deps: LinkDeps): Promise<LinkRead> {
  const empty = { title: "", company: "", location: "", description: "" };
  const checked = assertPublicUrl(raw);
  if (!checked.ok) return { ...empty, status: "rejected", url: raw, note: checked.reason };
  const url = stripTracking(checked.url);

  const link = parseAtsLink(url);
  if (link && link.provider !== "freshteam") {
    try {
      const job = await fromBoard(link, url, deps);
      if (job?.title && job.company) {
        return {
          status: "ok",
          url,
          title: job.title,
          company: job.company,
          location: job.locations.join(", "),
          description: job.description ?? "",
          note: null,
        };
      }
    } catch {
      // The API shape may have changed; the page is still worth a try.
    }
  }

  const page = await deps.page(url);
  if (page.status !== "ok") return { ...empty, status: page.status, url, note: page.reason };
  const read = extractFromHtml(page.html, page.url);
  return {
    status: read.status,
    url,
    title: read.job.title,
    company: read.job.company,
    location: read.job.locations.join(", "),
    description: read.job.description,
    note: read.note,
  };
}
