import { formatDistanceToNowStrict } from "date-fns";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin";
import { param, type SearchParams } from "@/lib/query";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Rules misses" };

const PAGE_SIZE = 50;

export default async function RulesMissesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const page = Math.max(1, Math.trunc(Number(param(await searchParams, "page"))) || 1);
  const start = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await createAdminClient()
    .from("rules_misses")
    .select("engine, category, term, hits, last_seen_at", { count: "exact" })
    .order("hits", { ascending: false })
    .order("term")
    .range(start, start + PAGE_SIZE - 1);
  if (error) throw new Error("Couldn’t load the log.");

  return (
    <>
      <PageHeader title="Rules misses" description="Words the rules didn’t recognise. Terms only, with no user details." />
      {data.length ? (
        <Table className="stacked-table">
          <TableHeader>
            <TableRow>
              <TableHead>Term</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Engine</TableHead>
              <TableHead>Times</TableHead>
              <TableHead>Last seen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((miss) => (
              <TableRow key={`${miss.engine}:${miss.category}:${miss.term}`}>
                <TableCell className="font-medium">{miss.term}</TableCell>
                <TableCell data-label="Category">{miss.category}</TableCell>
                <TableCell data-label="Engine" className="num">{miss.engine}</TableCell>
                <TableCell data-label="Times" className="num">{miss.hits}</TableCell>
                <TableCell data-label="Last seen" className="num">{formatDistanceToNowStrict(new Date(miss.last_seen_at), { addSuffix: true })}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="border-y py-6 text-sm text-muted-foreground">Nothing logged yet.</p>
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} href={(p) => `/admin/rules-misses?page=${p}`} />
    </>
  );
}
