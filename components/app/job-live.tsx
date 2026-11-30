"use client";

import { format, formatDistanceToNowStrict } from "date-fns";
import { Loader2, Play, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { checkJobLive } from "@/app/actions/jobs";
import { startRun } from "@/app/actions/run";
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

/** Starts a run. The server checks the job is still open first. */
export function RunJobButton({ jobId, compact }: { jobId: string; compact?: { label: string } }) {
  const [pending, startTransition] = useTransition();
  const [unsure, setUnsure] = useState(false);
  const [paused, setPaused] = useState<{ until: string; saidBy: string; runAnyway: boolean } | null>(null);

  const run = (runAnyway: boolean, overridePause = false) =>
    startTransition(async () => {
      const result = await startRun(jobId, runAnyway, overridePause);
      if (!result.ok) toast.error(result.error);
      else if (result.status === "paused") setPaused({ until: result.until, saidBy: result.saidBy, runAnyway });
      else if (result.status === "closed") toast.error(CLOSED);
      else if (result.status === "unknown") setUnsure(true);
      else toast.success("Run started. Follow it in Activity.");
    });

  const Icon = pending ? Loader2 : Play;
  return (
    <>
      {compact ? (
        <Button variant="outline" size="icon-sm" aria-label={compact.label} disabled={pending} onClick={() => run(false)}>
          <Icon className={pending ? "animate-spin" : undefined} aria-hidden />
        </Button>
      ) : (
        <Button size="sm" disabled={pending} onClick={() => run(false)}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {pending ? "Starting…" : "Run agent"}
        </Button>
      )}
      <Dialog open={paused !== null} onOpenChange={(open) => !open && setPaused(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Paused until {paused ? format(new Date(paused.until), "d MMM") : ""} because {paused?.saidBy || "someone there"} said no
            </DialogTitle>
            <DialogDescription>Asking this company again so soon may not go down well.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaused(null)}>
              Leave it
            </Button>
            <Button
              onClick={() => {
                const anyway = paused?.runAnyway ?? false;
                setPaused(null);
                run(anyway, true);
              }}
            >
              Override and run
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
                run(true);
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
