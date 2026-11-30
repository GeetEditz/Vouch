"use client";

import { Loader2 } from "lucide-react";
import { createContext, use, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { readLink, saveJobFromLink } from "@/app/actions/add-job";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AgentDialog = { open: (url?: string) => void };

const AgentDialogContext = createContext<AgentDialog | null>(null);

export function useAgentDialog() {
  const context = use(AgentDialogContext);
  if (!context) throw new Error("useAgentDialog must be inside AgentDialogProvider");
  return context;
}

type Details = { url: string; title: string; company: string; location: string; description: string };

const FIELDS = [
  ["title", "Job title"],
  ["company", "Company"],
  ["location", "Location"],
] as const;

/** Step one reads the link; step two shows what was read, to check and save. */
function JobLinkForm({ initialUrl, onDone }: { initialUrl: string; onDone: () => void }) {
  const [url, setUrl] = useState(initialUrl);
  const [details, setDetails] = useState<Details | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const read = () =>
    startTransition(async () => {
      setError(null);
      const result = await readLink(url);
      if (!result.ok) return setError(result.error);
      const { status, note: why, ...found } = result.read;
      if (status === "rejected") return setError(why ?? "That link can’t be used.");
      setNote(why);
      setDetails(found);
    });

  /** Saves the job, then runs the agent on it. A job that can't be run stays saved. */
  const save = (current: Details) =>
    startTransition(async () => {
      setError(null);
      const saved = await saveJobFromLink(current);
      if (!saved.ok) return setError(saved.error);
      const run = await startRun(saved.jobId);
      if (run.ok && run.status === "started") toast.success("Run started. Follow it in Activity.");
      else {
        const why = !run.ok ? run.error : run.status === "closed" ? "This job has closed." : run.status === "paused" ? "This company said no recently. Use Run agent in Jobs to override." : "We couldn’t confirm it is still open. Use Run agent in Jobs.";
        toast.warning(`Saved to your jobs. ${why}`);
      }
      onDone();
    });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (details) save(details);
        else read();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="job-url">Job link</Label>
        <Input
          id="job-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://…"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setDetails(null);
            setNote(null);
          }}
          aria-describedby={error ? "job-error" : undefined}
        />
      </div>

      {details ? (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            {note ?? "Check what we read, then save."}
          </p>
          {FIELDS.map(([key, label]) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={`job-${key}`}>{label}</Label>
              <Input
                id={`job-${key}`}
                autoComplete="off"
                value={details[key]}
                onChange={(event) => setDetails({ ...details, [key]: event.target.value })}
              />
            </div>
          ))}
        </>
      ) : null}

      {error ? (
        <p id="job-error" role="alert" className="text-sm text-destructive-text">
          {error}
        </p>
      ) : null}

      <DialogFooter>
        <Button type="submit" disabled={pending || !url.trim()}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {details ? (pending ? "Starting…" : "Save and run") : pending ? "Reading…" : "Read job"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AgentDialogProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  // Opened from code rather than a DialogTrigger, so remember where to return focus.
  const opener = useRef<HTMLElement | null>(null);
  const [prefill, setPrefill] = useState("");
  const [value] = useState<AgentDialog>(() => ({
    open: (url) => {
      setPrefill(url ?? "");
      opener.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    },
  }));

  return (
    <AgentDialogContext value={value}>
      {children}
      <Dialog
        open={isOpen}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setPrefill("");
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            if (!opener.current?.isConnected) return;
            event.preventDefault();
            opener.current.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Run the agent on a job</DialogTitle>
            <DialogDescription>
              Works with company careers pages, Greenhouse, Lever and Instahyre.
            </DialogDescription>
          </DialogHeader>
          {/* Mounted only while open, so each visit starts clean. */}
          <JobLinkForm initialUrl={prefill} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </AgentDialogContext>
  );
}

export function RunAgentButton(props: React.ComponentProps<typeof Button>) {
  const { open } = useAgentDialog();
  return <Button onClick={() => open()} {...props} />;
}
