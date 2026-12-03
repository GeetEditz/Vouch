import { formatDistanceStrict, formatDistanceToNowStrict } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/admin";
import { nextRun } from "@/lib/admin/cron";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Ingestion" };
export const dynamic = "force-dynamic";

// The owner reads times in India time; the scheduler itself runs in UTC.
const ZONE = "Asia/Kolkata";
// The scheduled jobs that bring jobs in, close old ones and match them to people.
const JOB_WORK = /^(ingest-|close-expired-jobs$|compute-matches$)/;
const LABELS: Record<string, string> = {
  "close-expired-jobs": "Close expired jobs",
  "compute-matches": "Match jobs to people",
  "ingest-resume": "Read uploaded resumes",
};
const label = (name: string) =>
  LABELS[name] ?? `Collect from ${name.replace(/^ingest-/, "").replace(/^./, (c) => c.toUpperCase())}`;

export default async function IngestPage() {
  await requireAdmin();
  const now = new Date();
  const schedules = await createAdminClient().rpc("admin_schedules");
  const planned = (schedules.data ?? [])
    .filter((job) => JOB_WORK.test(job.jobname))
    .map((job) => ({ ...job, next: job.active ? nextRun(job.schedule, now) : null }))
    .sort((a, b) => (a.next?.getTime() ?? Infinity) - (b.next?.getTime() ?? Infinity));

  // Enough rows to cover several days of every provider.
  const { data, error } = await createAdminClient()
    .from("ingest_runs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(300);
  if (error) throw new Error("Couldn’t load ingestion runs.");

  const providers = [...new Set(data.map((run) => run.provider))].sort();
  const latest = providers.map((provider) => {
    const runs = data.filter((run) => run.provider === provider);
    return { provider, run: runs[0]!, history: runs.filter((run) => run.finished_at).slice(0, 14).reverse() };
  });
  const peak = Math.max(1, ...data.map((run) => run.open_jobs));

  return (
    <>
      <PageHeader title="Ingestion" description="When new jobs are next collected, and how each provider’s latest runs went." />

      <h2 className="mb-3 font-semibold">Schedule</h2>
      {schedules.error ? (
        <p className="mb-10 border-y py-6 text-sm text-muted-foreground">The schedule can’t be read yet. The database needs the latest update.</p>
      ) : planned.length ? (
        <Table className="stacked-table mb-10 [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Next run (India time)</TableHead>
              <TableHead>Last run</TableHead>
              <TableHead>Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {planned.map((job) => (
              <TableRow key={job.jobname}>
                <TableCell>
                  <span className="block font-medium">{label(job.jobname)}</span>
                  <span className="num block text-xs text-muted-foreground">{job.schedule} UTC</span>
                </TableCell>
                <TableCell data-label="Next run (India time)" className="num">
                  {!job.active ? (
                    <Badge variant="outline">Paused</Badge>
                  ) : job.next ? (
                    <>
                      <time dateTime={job.next.toISOString()}>{formatInTimeZone(job.next, ZONE, "EEE d MMM, h:mm a")}</time>
                      <span className="block text-xs text-muted-foreground">{formatDistanceStrict(job.next, now, { addSuffix: true })}</span>
                    </>
                  ) : (
                    "Can’t tell"
                  )}
                </TableCell>
                <TableCell data-label="Last run" className="num">
                  {job.last_start ? formatDistanceToNowStrict(new Date(job.last_start), { addSuffix: true }) : "Not yet"}
                </TableCell>
                <TableCell data-label="Result">
                  {!job.last_status ? (
                    "–"
                  ) : job.last_status === "succeeded" ? (
                    <Badge variant="outline">Started fine</Badge>
                  ) : job.last_status === "failed" ? (
                    <Badge variant="destructive">Failed</Badge>
                  ) : (
                    <Badge>Running</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="mb-10 border-y py-6 text-sm text-muted-foreground">Nothing is scheduled.</p>
      )}

      <h2 className="mb-3 font-semibold">Latest run per provider</h2>
      {latest.length ? (
        <Table className="stacked-table">
          <TableHeader>
            <TableRow>
              <TableHead>Provider</TableHead>
              <TableHead>Last run</TableHead>
              <TableHead>Took</TableHead>
              <TableHead>Boards ok / failed</TableHead>
              <TableHead>New / updated / closed</TableHead>
              <TableHead>Open</TableHead>
              <TableHead>Open, recent runs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {latest.map(({ provider, run, history }) => (
              <TableRow key={provider}>
                <TableCell className="font-medium">{provider}</TableCell>
                <TableCell data-label="Last run" className="num">{formatDistanceToNowStrict(new Date(run.started_at), { addSuffix: true })}</TableCell>
                <TableCell data-label="Took" className="num">
                  {run.finished_at ? formatDistanceStrict(new Date(run.finished_at), new Date(run.started_at)) : "Running"}
                </TableCell>
                <TableCell data-label="Boards ok / failed" className="num">
                  {run.boards_ok} / {run.boards_failed}
                </TableCell>
                <TableCell data-label="New / updated / closed" className="num">
                  {run.jobs_new} / {run.jobs_updated} / {run.jobs_closed}
                </TableCell>
                <TableCell data-label="Open" className="num">{run.finished_at ? run.open_jobs : "–"}</TableCell>
                <TableCell data-label="Open, recent runs">
                  <div
                    className="flex h-8 w-32 items-end gap-0.5"
                    role="img"
                    aria-label={`Open jobs, oldest first: ${history.map((h) => h.open_jobs).join(", ") || "no finished runs"}`}
                  >
                    {history.map((h) => (
                      <span key={h.id} className="w-2 bg-primary" style={{ height: `${Math.max(4, (h.open_jobs / peak) * 100)}%` }} />
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="border-y py-6 text-sm text-muted-foreground">No ingestion has run yet.</p>
      )}
    </>
  );
}
