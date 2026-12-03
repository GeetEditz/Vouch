import { formatDistanceToNowStrict } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin";
import { emailQueue } from "@/lib/admin/data";

export const metadata: Metadata = { title: "Email queue" };
export const dynamic = "force-dynamic";

const KIND = { referral: "Referral", followup: "Follow-up", auto_reply: "Auto-reply" } as const;
const at = (iso: string | null, timezone: string) => (iso ? formatInTimeZone(new Date(iso), timezone, "EEE d MMM, h:mm a") : "–");

export default async function AdminQueuePage() {
  await requireAdmin();
  const { queued, recent } = await emailQueue();

  return (
    <>
      <PageHeader
        title="Email queue"
        description="Approved emails and when they can leave. Times are in each sender’s timezone; gaps between emails and daily limits can push them a little later."
      />

      <h2 className="mb-3 font-semibold">
        Waiting to send <span className="num text-muted-foreground">({queued.length})</span>
      </h2>
      {queued.length ? (
        <Table className="stacked-table mb-10 [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader>
            <TableRow>
              <TableHead>Sender</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Approved for</TableHead>
              <TableHead>Earliest send</TableHead>
              <TableHead>Window</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queued.map((email) => (
              <TableRow key={email.id}>
                <TableCell className="font-medium">{email.user}</TableCell>
                <TableCell data-label="To">
                  {email.company}
                  {email.role ? <span className="block text-xs text-muted-foreground">{email.role}</span> : null}
                </TableCell>
                <TableCell data-label="Type">{KIND[email.kind]}</TableCell>
                <TableCell data-label="Approved for" className="num">{at(email.scheduledFor, email.timezone)}</TableCell>
                <TableCell data-label="Earliest send" className="num">
                  {email.sending ? <Badge>Sending now</Badge> : email.earliest ? at(email.earliest, email.timezone) : "Can’t tell"}
                </TableCell>
                <TableCell data-label="Window" className="num text-muted-foreground">{email.window}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="mb-10 border-y py-6 text-sm text-muted-foreground">Nothing is waiting to send.</p>
      )}

      <h2 className="mb-3 font-semibold">Latest sent and failed</h2>
      {recent.length ? (
        <Table className="stacked-table [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader>
            <TableRow>
              <TableHead>Sender</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recent.map((email) => (
              <TableRow key={email.id}>
                <TableCell className="font-medium">{email.user}</TableCell>
                <TableCell data-label="To">
                  {email.company}
                  {email.role ? <span className="block text-xs text-muted-foreground">{email.role}</span> : null}
                </TableCell>
                <TableCell data-label="Type">{KIND[email.kind]}</TableCell>
                <TableCell data-label="Result">
                  {email.status === "sent" ? (
                    <Badge variant="outline">Sent</Badge>
                  ) : (
                    <>
                      <Badge variant="destructive">Failed</Badge>
                      {email.error ? <span className="mt-1 block text-xs text-muted-foreground">{email.error}</span> : null}
                    </>
                  )}
                </TableCell>
                <TableCell data-label="When" className="num">
                  {formatDistanceToNowStrict(new Date(email.sentAt ?? email.updatedAt), { addSuffix: true })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="border-y py-6 text-sm text-muted-foreground">Nothing has been sent yet.</p>
      )}
    </>
  );
}
