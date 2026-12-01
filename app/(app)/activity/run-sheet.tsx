"use client";

import { formatInTimeZone } from "date-fns-tz";
import { Check, ExternalLink, ThumbsDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, Fragment, useEffect } from "react";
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

import { approveDrafts, cancelEmail, recordAnswer, setRunOutcome, updateDraft } from "./actions";
import { closePanel, panelView, settlePanel, usePanel } from "./panel-store";

const ANSWERS = [
  ["replied", "They replied"],
  ["declined", "They said no"],
  ["stop", "Asked to stop"],
  ["bounced", "It bounced"],
] as const;
const MARKED: Record<string, string> = { replied: "They replied", declined: "They said no", stop: "Asked to stop", bounced: "Bounced" };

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

      {email.kind === "followup" && email.status === "draft" ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Check your inbox before approving: send this only if they haven’t answered.
        </p>
      ) : null}
      {email.status === "sent" && email.kind !== "auto_reply" ? (
        <div role="group" aria-label={`What came back from ${email.contacts?.full_name ?? email.to_email}`} className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Heard back?</span>
          {ANSWERS.map(([value, label]) => (
            <Button key={value} size="sm" variant="outline" disabled={pending} onClick={() => run(() => recordAnswer({ outreachId: email.id, answer: value }), "Saved")}>
              {label}
            </Button>
          ))}
        </div>
      ) : null}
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

function Answer({ reply, timezone }: { reply: RunDetail["replies"][number]; timezone: string }) {
  const marked = (reply.classification as { markedByUser?: string } | null)?.markedByUser;
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-4 text-sm">
      <span className="break-all">{reply.from_email}</span>
      <Badge variant="outline">{(marked && MARKED[marked]) || "Reply"}</Badge>
      <time dateTime={reply.received_at} className="num ml-auto text-xs text-muted-foreground">
        {formatInTimeZone(reply.received_at, timezone, "d MMM, HH:mm")}
      </time>
    </li>
  );
}

export function RunSheet({ detail, timezone }: { detail: RunDetail | null; timezone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, run] = useAction();

  const asked = usePanel();
  const loadedId = detail?.run.id ?? null;
  const view = panelView(asked, loadedId);

  // What was asked for has arrived, or the page has dropped what was closed.
  useEffect(() => {
    if ((asked.opening && asked.opening === loadedId) || (asked.closed && asked.closed !== loadedId)) settlePanel();
  }, [asked, loadedId]);

  const close = () => {
    closePanel(loadedId);
    router.replace(`${pathname}${withParams(params.toString(), { run: null })}`, { scroll: false });
  };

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
    <Sheet open={view.open} onOpenChange={(open) => !open && close()}>
      <SheetContent className="w-full gap-0 overflow-y-auto overscroll-contain sm:max-w-xl">
        {view.loading || !detail ? (
          <SheetHeader className="p-5">
            <SheetTitle className="text-lg">Loading…</SheetTitle>
            <SheetDescription>Getting this run.</SheetDescription>
            <div aria-hidden className="mt-4 space-y-3">
              <div className="h-6 w-2/3 animate-pulse rounded-md bg-muted" />
              <div className="h-24 animate-pulse rounded-xl bg-muted" />
              <div className="h-40 animate-pulse rounded-xl bg-muted" />
            </div>
          </SheetHeader>
        ) : (
          // Keyed so editing state never carries from one run to another.
          <Fragment key={detail.run.id}>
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
                  <h3 className="mb-2 text-sm font-semibold">What came back</h3>
                  <ul className="space-y-3">
                    {detail.replies.map((reply) => (
                      <Answer key={reply.id} reply={reply} timezone={timezone} />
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
          </Fragment>
        )}
      </SheetContent>
    </Sheet>
  );
}
