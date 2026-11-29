import { Activity, Link2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { RunAgentButton } from "@/components/app/agent-dialog";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import {
  ACTIVITY_PAGE_SIZE,
  ACTIVITY_TABS,
  getActivity,
  getRunDetail,
  parseStatus,
  type ActivityFilters,
} from "@/lib/data/activity";
import { getProfile } from "@/lib/data/shell";
import { pageNumber, param, withParams, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { ActivityTable } from "./activity-table";
import { ApproveAll } from "./approve-all";
import { ActivityFilterBar } from "./filters";
import { RunSheet } from "./run-sheet";

export const metadata: Metadata = { title: "Job Referral Activity" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const by = param(params, "by");
  const filters: ActivityFilters = {
    tab: ACTIVITY_TABS.find((t) => t.key === param(params, "tab"))?.key ?? "all",
    q: param(params, "q"),
    by: by === "manual" || by === "auto" ? by : "",
    status: parseStatus(param(params, "status")),
    from: param(params, "from"),
    to: param(params, "to"),
    page: pageNumber(param(params, "page")),
  };

  const profile = await getProfile();
  const runId = param(params, "run");
  const supabase = await createClient();
  const [data, detail, drafts] = await Promise.all([
    getActivity(filters, profile.timezone),
    runId ? getRunDetail(runId) : null,
    supabase.from("outreach").select("id", { count: "exact", head: true }).eq("status", "draft"),
  ]);

  const query = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, Array.isArray(value) ? (value[0] ?? "") : value]],
    ),
  ).toString();
  const hasFilters = Boolean(filters.q || filters.by || filters.status || filters.from || filters.to);

  return (
    <>
      <PageHeader title="Job Referral Activity">
        <RunAgentButton variant="outline" size="sm">
          <Link2 aria-hidden />
          Paste job link
        </RunAgentButton>
      </PageHeader>

      <nav aria-label="Activity views" className="mb-4 overflow-x-auto border-b">
        <ul className="flex">
          {ACTIVITY_TABS.map((tab) => {
            const active = tab.key === filters.tab;
            return (
              <li key={tab.key}>
                <Link
                  href={`/activity${withParams("", { tab: tab.key === "all" ? null : tab.key })}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-2 px-3 py-2 text-sm whitespace-nowrap focus-visible:-outline-offset-2",
                    active
                      ? "font-semibold after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                  <span className="num text-xs">{data.counts[tab.key]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Remount on tab change so the search box resets with the URL. */}
      <ActivityFilterBar key={filters.tab} />

      {filters.tab === "drafts" && drafts.count ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
          <p className="text-sm">
            <span className="num">{drafts.count}</span> emails are waiting for your approval. Open a
            row to read or edit them.
          </p>
          <ApproveAll draftEmails={drafts.count} />
        </div>
      ) : null}

      {data.rows.length ? (
        <>
          <ActivityTable rows={data.rows} timezone={profile.timezone} />
          <Pagination
            page={filters.page}
            pageSize={ACTIVITY_PAGE_SIZE}
            total={data.total}
            href={(page) => `/activity${withParams(query, { page: page === 1 ? null : String(page) })}`}
          />
        </>
      ) : (
        <EmptyState
          icon={Activity}
          message={hasFilters ? "No runs match these filters." : "Nothing here yet."}
          action={
            <Button asChild variant="outline">
              <Link href={hasFilters || filters.tab !== "all" ? "/activity" : "/jobs"}>
                {hasFilters || filters.tab !== "all" ? "Show all activity" : "Browse jobs"}
              </Link>
            </Button>
          }
        />
      )}

      <RunSheet key={detail?.run.id ?? "none"} detail={detail} timezone={profile.timezone} />
    </>
  );
}
