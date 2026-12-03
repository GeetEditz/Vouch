import { formatDistanceToNowStrict } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin";
import { usersOverview } from "@/lib/admin/data";

export const metadata: Metadata = { title: "Users" };
export const dynamic = "force-dynamic";

const ago = (at: string | null) => (at ? formatDistanceToNowStrict(new Date(at), { addSuffix: true }) : "–");
const GMAIL = { active: "Connected", expired: "Expired", revoked: "Revoked" } as const;

export default async function AdminUsersPage() {
  await requireAdmin();
  const users = await usersOverview();

  return (
    <>
      <PageHeader title="Users" description="Every account, its Gmail and sending settings, and what it has sent. Times are in each user’s own timezone." />
      {users.length ? (
        <Table className="stacked-table [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Gmail</TableHead>
              <TableHead>Sending window</TableHead>
              <TableHead>Autopilot</TableHead>
              <TableHead>Runs, 7 days</TableHead>
              <TableHead>Drafts / queued / sent / failed</TableHead>
              <TableHead>Next send</TableHead>
              <TableHead>Last sent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <span className="block font-medium">{user.name || "No name yet"}</span>
                  <span className="block text-xs break-all text-muted-foreground">{user.email}</span>
                  <span className="block text-xs text-muted-foreground">
                    Joined {ago(user.joined)} · seen {ago(user.lastSignIn)}
                    {user.onboarded ? "" : " · not onboarded"}
                  </span>
                </TableCell>
                <TableCell data-label="Plan">
                  <Badge variant={user.planExpired ? "destructive" : "outline"} className="capitalize">
                    {user.plan}
                    {user.planExpired ? " · expired" : ""}
                  </Badge>
                </TableCell>
                <TableCell data-label="Gmail">{user.gmail ? GMAIL[user.gmail] : <span className="text-muted-foreground">Not connected</span>}</TableCell>
                <TableCell data-label="Sending window" className="num">
                  {user.window}
                  <span className="block text-xs text-muted-foreground">
                    {user.timezone} · up to {user.dailyCap}/day
                  </span>
                </TableCell>
                <TableCell data-label="Autopilot">{user.autopilot}</TableCell>
                <TableCell data-label="Runs, 7 days" className="num">{user.runs7}</TableCell>
                <TableCell data-label="Drafts / queued / sent / failed" className="num">
                  {user.drafts} / {user.queued} / {user.sent} / {user.failed}
                </TableCell>
                <TableCell data-label="Next send" className="num">
                  {user.nextSend ? (
                    <time dateTime={user.nextSend}>{formatInTimeZone(new Date(user.nextSend), user.timezone, "EEE d MMM, h:mm a")}</time>
                  ) : user.queued ? (
                    "Unknown"
                  ) : (
                    "–"
                  )}
                </TableCell>
                <TableCell data-label="Last sent" className="num">{ago(user.lastSent)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="border-y py-6 text-sm text-muted-foreground">No accounts yet.</p>
      )}
    </>
  );
}
