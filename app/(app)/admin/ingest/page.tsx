import { formatDistanceStrict, formatDistanceToNowStrict } from "date-fns";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Ingestion" };

export default async function IngestPage() {
  await requireAdmin();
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
      <PageHeader title="Ingestion" description="The latest run for each provider, and open jobs over its last runs." />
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
