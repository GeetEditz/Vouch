import { format, parseISO } from "date-fns";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createAdminClient } from "@/lib/supabase/admin";

/** Boards found in job links, and boards that listed jobs for the first time, by week. */
export async function WeeklyReport() {
  const { data, error } = await createAdminClient().rpc("board_weekly_report", { weeks: 8 });
  if (error) throw new Error("Couldn’t load the weekly report.");

  return (
    <section aria-labelledby="weekly" className="mb-8">
      <h2 id="weekly" className="mb-2 font-semibold">
        Last 8 weeks
      </h2>
      <Table className="max-w-md">
        <TableHeader>
          <TableRow>
            <TableHead>Week from</TableHead>
            <TableHead>Discovered</TableHead>
            <TableHead>Activated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((row) => (
            <TableRow key={row.week}>
              <TableCell className="num">{format(parseISO(row.week), "d MMM")}</TableCell>
              <TableCell className="num">{row.discovered}</TableCell>
              <TableCell className="num">{row.activated}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
