/** Pasted links: which job on which board, and what we read from it. */
import { describe, expect, it } from "vitest";

import { parseAtsLink } from "@/lib/jobs/ats-link";
import type { PageResult } from "@/lib/jobs/fetch-page";
import { readJobLink, type LinkDeps } from "@/lib/jobs/read-link";
import { HttpError } from "@/supabase/functions/_shared/ingest/http";

const UUID = "0b9c6e0a-1111-4222-8333-444455556666";

describe("parsing a board link", () => {
  it.each<[string, string | null]>([
    ["https://boards.greenhouse.io/acme/jobs/123", "greenhouse:123"],
    ["https://boards.greenhouse.io/embed/job_app?for=acme&token=55", "greenhouse:55"],
    [`https://jobs.lever.co/acme/${UUID}`, `lever:${UUID}`],
    [`https://jobs.ashbyhq.com/acme/${UUID}/application`, `ashby:${UUID}`],
    ["https://acme.keka.com/careers/jobdetails/7", "keka:acme:7"],
    ["https://acme.zohorecruit.in/jobs/Careers/99/sde", "zoho:acme.zohorecruit.in:99"],
    ["https://jobs.lever.co/acme", "lever:null"],
    ["https://acme.recruitee.com/o/sde", "recruitee:null"],
    ["https://example.com/jobs/1", null],
  ])("%s", (url, want) => {
    const link = parseAtsLink(url);
    expect(link ? `${link.provider}:${link.externalId}` : null).toBe(want);
  });
});

function deps(routes: Record<string, unknown>, page: PageResult = { status: "needs_input", reason: "Fill it in." }) {
  const calls: string[] = [];
  const using: LinkDeps = {
    http: {
      json: async (url) => {
        calls.push(url);
        const key = Object.keys(routes).find((route) => url.includes(route));
        if (!key) throw new HttpError(404, url);
        return routes[key];
      },
      text: async () => "",
    },
    page: async (url) => (calls.push(`page ${url}`), page),
  };
  return { using, calls };
}

describe("reading a pasted link", () => {
  it("uses the board API for a Greenhouse job and strips tracking", async () => {
    const { using, calls } = deps({ "jobs/123": { id: 123, title: "SDE", company_name: "Acme", location: { name: "Pune" }, content: "Go", absolute_url: "https://boards.greenhouse.io/acme/jobs/123" } });
    const read = await readJobLink("https://boards.greenhouse.io/acme/jobs/123?utm_source=x&gh_src=y", using);
    expect(read).toMatchObject({ status: "ok", title: "SDE", company: "Acme", location: "Pune", url: "https://boards.greenhouse.io/acme/jobs/123" });
    expect(calls).toEqual(["https://boards-api.greenhouse.io/v1/boards/acme/jobs/123"]);
  });

  it("finds a job in a listing by its URL", async () => {
    const offer = { id: 1, title: "QA", company_name: "Acme", careers_url: "https://acme.recruitee.com/o/qa", city: "Pune" };
    const { using } = deps({ "recruitee.com/api": { offers: [offer] } });
    expect(await readJobLink("https://acme.recruitee.com/o/qa", using)).toMatchObject({ status: "ok", title: "QA" });
  });

  it("falls back to the page when the API can't answer", async () => {
    const html = `<script type="application/ld+json">{"@type":"JobPosting","title":"Data Engineer","hiringOrganization":"Zed","description":"Responsibilities and requirements: Spark. Apply now."}</script>`;
    const { using } = deps({}, { status: "ok", html, url: `https://jobs.lever.co/acme/${UUID}` });
    expect(await readJobLink(`https://jobs.lever.co/acme/${UUID}`, using)).toMatchObject({ title: "Data Engineer", company: "Zed" });
  });

  it("passes on why a page couldn't be read, and rejects private links without a request", async () => {
    const closed = deps({});
    expect(await readJobLink("https://careers.example.com/1", closed.using)).toMatchObject({ status: "needs_input", note: "Fill it in.", title: "" });
    const local = deps({});
    expect(await readJobLink("http://127.0.0.1/admin", local.using)).toMatchObject({ status: "rejected" });
    expect(local.calls).toEqual([]);
  });
});
