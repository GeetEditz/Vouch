"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { Loader2, Play, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { checkJobLive } from "@/app/actions/jobs";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CLOSED = "This job just closed";

/** When the job was last confirmed open, by a crawl or a live check. */
export function VerifiedLive({ at }: { at: string | null }) {
  if (!at) return null;
  return (
    <p className="num mt-1 text-xs text-muted-foreground">
      Verified live{" "}
      <time dateTime={at} suppressHydrationWarning>
        {formatDistanceToNowStrict(new Date(at), { addSuffix: true })}
      </time>
    </p>
  );
}

/** Checks the job is still open before anything is started for it. */
export function RunJobButton({ jobId, compact }: { jobId: string; compact?: { label: string } }) {
  const [pending, startTransition] = useTransition();
  const [unsure, setUnsure] = useState(false);
  // Phase 4 creates the run here.
  const start = () => toast.info("This job is open. Agent runs aren’t available yet, so nothing was started.");

  const run = () =>
    startTransition(async () => {
      const result = await checkJobLive(jobId);
      if (!result.ok) toast.error(result.error);
      else if (result.status === "closed") toast.error(CLOSED);
      else if (result.status === "unknown") setUnsure(true);
      else start();
    });

  const Icon = pending ? Loader2 : Play;
  return (
    <>
      {compact ? (
        <Button variant="outline" size="icon-sm" aria-label={compact.label} disabled={pending} onClick={run}>
          <Icon className={pending ? "animate-spin" : undefined} aria-hidden />
        </Button>
      ) : (
        <Button size="sm" disabled={pending} onClick={run}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {pending ? "Checking…" : "Run agent"}
        </Button>
      )}
      <Dialog open={unsure} onOpenChange={setUnsure}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Couldn’t confirm this job is still open. Run anyway?</DialogTitle>
            <DialogDescription>The job’s site didn’t answer in time.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUnsure(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setUnsure(false);
                toast.info("Agent runs aren’t available yet. Nothing was started.");
              }}
            >
              Run anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RefreshJobButton({ jobId, title }: { jobId: string; title: string }) {
  const [pending, startTransition] = useTransition();

  const refresh = () =>
    startTransition(async () => {
      const result = await checkJobLive(jobId);
      if (!result.ok) toast.error(result.error);
      else if (result.status === "closed") toast.error(CLOSED);
      else if (result.status === "unknown") toast.warning("Couldn’t confirm this job is still open.");
      else toast.success("Still open");
    });

  return (
    <Button variant="ghost" size="icon-sm" aria-label={`Refresh ${title}`} disabled={pending} onClick={refresh}>
      <RefreshCw className={pending ? "animate-spin" : undefined} aria-hidden />
    </Button>
  );
}
