import { formatDistanceToNowStrict } from "date-fns";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin";
import { param, type SearchParams } from "@/lib/query";
import { createAdminClient } from "@/lib/supabase/admin";

import { AddBoard, BoardActions } from "./board-controls";
import { WeeklyReport } from "./weekly-report";

export const metadata: Metadata = { title: "Job boards" };

const PAGE_SIZE = 50;

export default async function BoardsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const page = Math.max(1, Math.trunc(Number(param(await searchParams, "page"))) || 1);
  const db = createAdminClient();
  const start = (page - 1) * PAGE_SIZE;
  const boards = await db
    .from("boards")
    .select("id, provider, board, company_name, status, added_by", { count: "exact" })
    .eq("is_demo", false)
    .order("provider")
    .order("board")
    .range(start, start + PAGE_SIZE - 1);
  if (boards.error) throw new Error("Couldn’t load boards.");
  // One query for the health of every board on the page.
  const health = await db
    .from("board_health")
    .select("provider, board, consecutive_failures, last_error, last_success_at, last_count")
    .in("board", boards.data.map((b) => b.board));
  const byBoard = new Map((health.data ?? []).map((h) => [`${h.provider}:${h.board}`, h]));

  return (
    <>
      <PageHeader title="Job boards" description="Boards are retired, never deleted." />
      <WeeklyReport />
      <AddBoard />
      <Table className="stacked-table">
        <TableHeader>
          <TableRow>
            <TableHead>Board</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last success</TableHead>
            <TableHead>Jobs kept</TableHead>
            <TableHead>Problem</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {boards.data.map((board) => {
            const state = byBoard.get(`${board.provider}:${board.board}`);
            return (
              <TableRow key={board.id}>
                <TableCell>
                  <span className="font-medium">{board.company_name || board.board}</span>
                  <span className="num block text-xs text-muted-foreground">
                    {board.provider} · {board.board} · {board.added_by}
                  </span>
                </TableCell>
                <TableCell data-label="Status">
                  <Badge variant="outline">{board.status}</Badge>
                </TableCell>
                <TableCell data-label="Last success" className="num">
                  {state?.last_success_at ? formatDistanceToNowStrict(new Date(state.last_success_at), { addSuffix: true }) : "Never"}
                </TableCell>
                <TableCell data-label="Jobs kept" className="num">{state?.last_count ?? "–"}</TableCell>
                <TableCell data-label="Problem" className="max-w-60 text-xs break-words whitespace-normal">
                  {state?.consecutive_failures ? `${state.consecutive_failures}× ${state.last_error ?? ""}` : "–"}
                </TableCell>
                <TableCell data-label="">
                  <BoardActions id={board.id} name={board.board} retired={board.status === "retired"} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Pagination page={page} pageSize={PAGE_SIZE} total={boards.count ?? 0} href={(p) => `/admin/boards?page=${p}`} />
    </>
  );
}
