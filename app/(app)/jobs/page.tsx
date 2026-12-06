import { Briefcase } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { TrackView } from "@/components/analytics/track";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import { getJobs, JOBS_PAGE_SIZE, type JobFilters } from "@/lib/data/jobs";
import { getShellData } from "@/lib/data/shell";
import { refreshJobs } from "@/lib/data/refresh";
import { pageNumber, param, withParams, type SearchParams } from "@/lib/query";

import { JobFilterBar } from "./job-filters";
import { JobList } from "./job-list";

export const metadata: Metadata = { title: "Jobs" };

const number = (value: string, max: number) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};

export default async function JobsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const size = param(params, "size");
  const filters: JobFilters = {
    q: param(params, "q"),
    location: param(params, "location"),
    remote: param(params, "remote") === "1",
    exp: number(param(params, "exp"), 60),
    size: size === "small" || size === "mid" || size === "large" ? size : "",
    within: number(param(params, "within"), 365),
    min: number(param(params, "min"), 100),
    hideRun: param(params, "hide_run") === "1",
    sort: param(params, "sort") === "match" ? "match" : "newest",
    page: pageNumber(param(params, "page")),
  };

  const [data, shell] = await Promise.all([getJobs(filters), getShellData(), refreshJobs()]);
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) =>
      typeof value === "string" ? [[key, value]] : [],
    ),
  ).toString();

  return (
    <>
      <PageHeader title="Jobs" description="Matched to your profile. Blocked companies are hidden." />
      {/* Which filters, never what was typed in them. */}
      <TrackView event="jobs_viewed" properties={{ count_shown: data.rows.length, filters_used: Object.keys(params) }} />
      <JobFilterBar locations={data.locations} />
      {data.rows.length ? (
        <>
          {/* Selection resets when the list changes. */}
          <JobList key={query} jobs={data.rows} runsLeft={Math.max(shell.runs.limit - shell.runs.used, 0)} />
          <Pagination
            page={filters.page}
            pageSize={JOBS_PAGE_SIZE}
            total={data.total}
            href={(page) => `/jobs${withParams(query, { page: page === 1 ? null : String(page) })}`}
          />
        </>
      ) : (
        <EmptyState
          icon={Briefcase}
          message={query ? "No jobs match these filters." : "No matched jobs yet."}
          action={
            <Button asChild variant="outline">
              <Link href={query ? "/jobs" : "/profile"}>
                {query ? "Clear filters" : "Check your profile"}
              </Link>
            </Button>
          }
        />
      )}
    </>
  );
}
