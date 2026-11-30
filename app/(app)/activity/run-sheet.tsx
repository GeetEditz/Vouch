"use client";

import { formatInTimeZone } from "date-fns-tz";
import { Check, ExternalLink, ThumbsDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { InterviewButton } from "@/components/analytics/track";
import { EngineLabel, OutreachStatusBadge, RunStatusBadge } from "@/components/app/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { RunDetail } from "@/lib/data/activity";
import { withParams } from "@/lib/query";
import type { ActionResult } from "@/lib/result";
import { APPROVED_NOTE } from "@/lib/run-status";

import { approveAutoReply, approveDrafts, cancelEmail, dismissAutoReply, setRunOutcome, updateDraft } from "./actions";

const NOT_A_REPLY: Record<string, string> = { bounce: "Bounced", out_of_office: "Out of office", ignore: "Automatic" };

/** Why a reply looks like a scam, from what the reader recorded. */
function scamReasons(classification: unknown): string[] {
  const reasons = (classification as { scamReasons?: unknown } | null)?.scamReasons;
  return Array.isArray(reasons) ? reasons.filter((r): r is string => typeof r === "string") : [];
}

const KIND = { referral: "Referral request", followup: "Follow-up", auto_reply: "Auto-reply" } as const;

function useAction() {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult<unknown>>, success: string, after?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(success);
        after?.();
      } else toast.error(result.error);
    });
  return [pending, run] as const;
}

function Email({ email, timezone }: { email: RunDetail["outreach"][number]; timezone: string }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [subject, setSubject] = useState(email.subject);
  const [body, setBody] = useState(email.body);
  const [pending, run] = useAction();
  const when = email.sent_at ?? email.scheduled_for;
  const open = email.status === "draft" || email.status === "scheduled";

  return (
    <li className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{KIND[email.kind]}</span>
        <OutreachStatusBadge status={email.status} />
        <EngineLabel engine={email.engine} />
        {when ? (
          <time dateTime={when} className="num ml-auto text-xs text-muted-foreground">
            {formatInTimeZone(when, timezone, "d MMM, HH:mm")}
          </time>
        ) : null}
      </div>
      <p className="mt-1 text-sm break-words text-muted-foreground">
        {email.contacts?.full_name} · {email.to_email}
      </p>

      {editing ? (
        <div className="mt-3 space-y-2">
          <Input aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Textarea
            aria-label="Email body"
            className="min-h-48"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </div>
      ) : (
        <details className="mt-2 text-sm" open={email.status === "draft"}>
          <summary className="cursor-pointer rounded-sm font-medium break-words">{email.subject}</summary>
          <p className="mt-2 break-words whitespace-pre-wrap">{email.body}</p>
        </details>
      )}

      {open ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {confirming ? (
            <div role="alertdialog" aria-label="Confirm cancelling this email" className="flex flex-wrap items-center gap-2">
              <p className="text-sm">Cancel this email? It can’t be restored.</p>
              <Button
                size="sm"
                variant="destructive"
                disabled={pending}
                onClick={() => run(() => cancelEmail(email.id), "Email cancelled", () => setConfirming(false))}
              >
                Yes, cancel it
              </Button>
              <Button size="sm" variant="outline" autoFocus onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          ) : editing ? (
            <>
              <Button
                size="sm"
                disabled={pending}
                onClick={() =>
                  run(() => updateDraft({ id: email.id, subject, body }), "Draft saved", () =>
                    setEditing(false),
                  )
                }
              >
                Save
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSubject(email.subject);
                  setBody(email.body);
                  setEditing(false);
                }}
              >
                Discard changes
              </Button>
            </>
          ) : (
            <>
              {email.status === "draft" ? (
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() => run(() => approveDrafts([email.id]), APPROVED_NOTE)}
                >
                  Approve
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(true)}>
                {email.kind === "followup" ? "Cancel follow-up" : "Cancel"}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </li>
  );
}

function Reply({ reply, timezone }: { reply: RunDetail["replies"][number]; timezone: string }) {
  const [pending, run] = useAction();
  const action = Array.isArray(reply.auto_reply_actions)
    ? reply.auto_reply_actions[0]
    : reply.auto_reply_actions;

  return (
    <li className="rounded-xl border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold break-all">{reply.from_email}</span>
        {reply.kind === "suspicious" ? (
          <Badge variant="destructive">Possible scam</Badge>
        ) : NOT_A_REPLY[reply.kind] ? (
          <Badge variant="outline">{NOT_A_REPLY[reply.kind]}</Badge>
        ) : (
          <Badge variant={reply.sentiment === "positive" ? "default" : "outline"} className="capitalize">
            {reply.sentiment}
          </Badge>
        )}
        <time dateTime={reply.received_at} className="num ml-auto text-xs text-muted-foreground">
          {formatInTimeZone(reply.received_at, timezone, "d MMM, HH:mm")}
        </time>
      </div>
      <p className="mt-2 break-words whitespace-pre-wrap">
        {reply.body ?? "The message text was removed after 90 days."}
      </p>
      {reply.kind === "suspicious" ? (
        <p role="note" className="mt-2 text-destructive-text">
          This message {scamReasons(reply.classification).join(", and ")}. Don’t send money, ID numbers or one-time codes.
        </p>
      ) : null}

      {action?.draft_body ? (
        <div className="mt-3 rounded-lg border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">
              {action.status === "sent"
                ? "Reply handed to the sender"
                : action.status === "skipped"
                  ? "Draft dismissed"
                  : "Draft reply"}
            </span>
            {action.status === "needs_user" ? <Badge variant="destructive">Needs you</Badge> : null}
            <EngineLabel engine={action.engine} />
            {action.confidence !== null ? (
              <span className="num ml-auto text-xs text-muted-foreground">
                {Math.round(action.confidence * 100)}% confident
              </span>
            ) : null}
          </div>
          <p className="mt-2 break-words whitespace-pre-wrap">{action.draft_body}</p>
          {action.status === "needs_user" && action.reasons.length ? (
            <p className="mt-2 text-muted-foreground">Held because {action.reasons.join("; ")}.</p>
          ) : null}
          {action.status === "needs_user" ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" disabled={pending} onClick={() => run(() => approveAutoReply(action.id), APPROVED_NOTE)}>
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(action.draft_body ?? "").then(
                    () => toast.success("Draft copied. Paste it into your reply in Gmail."),
                    () => toast.error("Couldn’t copy the draft."),
                  );
                }}
              >
                Copy draft
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => run(() => dismissAutoReply(action.id), "Marked as handled")}
              >
                Mark handled
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function RunSheet({ detail, timezone }: { detail: RunDetail | null; timezone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, run] = useAction();

  const close = () =>
    router.push(`${pathname}${withParams(params.toString(), { run: null })}`, { scroll: false });

  const job = detail?.run.jobs;
  const outcome = detail?.run.outcome ?? null;

  const outcomeButton = (value: "got_referral" | "not_interested", label: string, icon: React.ReactNode) => (
    <Button
      size="sm"
      variant={outcome === value ? "default" : "outline"}
      aria-pressed={outcome === value}
      disabled={pending}
      onClick={() =>
        detail &&
        run(
          () => setRunOutcome({ runId: detail.run.id, outcome: outcome === value ? null : value }),
          outcome === value ? "Mark removed" : "Saved",
        )
      }
    >
      {icon}
      {label}
    </Button>
  );

  return (
    <Sheet open={Boolean(detail)} onOpenChange={(open) => !open && close()}>
      <SheetContent className="w-full gap-0 overflow-y-auto overscroll-contain sm:max-w-xl">
        {detail ? (
          <>
            <SheetHeader className="border-b p-5">
              <SheetTitle className="text-lg">{job?.title}</SheetTitle>
              <SheetDescription>
                {job?.companies?.name} · {job?.locations.join(", ")}
              </SheetDescription>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <RunStatusBadge status={detail.run.status} />
                <Badge variant="outline">{detail.run.trigger === "auto" ? "Auto" : "You"}</Badge>
                {job?.url ? (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm underline underline-offset-4"
                  >
                    Job posting
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </div>
              {detail.run.error ? (
                <p role="alert" className="mt-2 rounded-lg border border-destructive p-3 text-sm">
                  {detail.run.error}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-3">
                {outcomeButton("got_referral", "Got referral", <Check aria-hidden />)}
                {outcomeButton("not_interested", "Not interested", <ThumbsDown aria-hidden />)}
                {outcome === "got_referral" || detail.run.status === "replied" ? <InterviewButton key={detail.run.id} /> : null}
              </div>
            </SheetHeader>

            <div className="space-y-6 p-5">
              {job?.description ? (
                <section>
                  <h3 className="mb-1 text-sm font-semibold">Job summary</h3>
                  <p className="line-clamp-4 text-sm break-words">{job.description}</p>
                </section>
              ) : null}

              <section>
                <h3 className="mb-2 text-sm font-semibold">Timeline</h3>
                {detail.events.length ? (
                  <ol className="border-l pl-4">
                    {detail.events.map((event) => (
                      <li key={event.id} className="relative pb-3 text-sm last:pb-0">
                        <span aria-hidden className="absolute top-1.5 -left-[1.2rem] size-1.5 bg-primary" />
                        <p>{event.message}</p>
                        <time dateTime={event.created_at} className="num text-xs text-muted-foreground">
                          {formatInTimeZone(event.created_at, timezone, "d MMM, HH:mm")}
                        </time>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">Nothing has happened yet.</p>
                )}
              </section>

              {detail.replies.length ? (
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Replies</h3>
                  <ul className="space-y-3">
                    {detail.replies.map((reply) => (
                      <Reply key={reply.id} reply={reply} timezone={timezone} />
                    ))}
                  </ul>
                </section>
              ) : null}

              <section>
                <h3 className="mb-2 text-sm font-semibold">Emails</h3>
                {detail.outreach.length ? (
                  <ul className="space-y-3">
                    {detail.outreach.map((email) => (
                      <Email key={email.id} email={email} timezone={timezone} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No emails for this run.</p>
                )}
              </section>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
