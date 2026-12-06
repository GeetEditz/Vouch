"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { ArrowUpRight, Play } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { track } from "@/lib/analytics/client";
import { startRun } from "@/app/actions/run";
import { RefreshJobButton, RunJobButton, VerifiedLive } from "@/components/app/job-live";
import { KnownContactButton } from "@/components/app/known-contact";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { JobRow } from "@/lib/data/jobs";

function experience(job: JobRow) {
  if (job.exp_min === null && job.exp_max === null) return null;
  if (job.exp_max === null) return `${job.exp_min}+ yrs`;
  return `${job.exp_min ?? 0}–${job.exp_max} yrs`;
}

export function JobList({ jobs, runsLeft }: { jobs: JobRow[]; runsLeft: number }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const selectable = jobs.filter((job) => !job.already_run);
  const chosen = selectable.filter((job) => selected.has(job.job_id));
  const allChosen = selectable.length > 0 && chosen.length === selectable.length;

  const [starting, startTransition] = useTransition();
  // One at a time, so a limit or a closed job stops cleanly and is reported.
  const runSelected = () =>
    startTransition(async () => {
      let started = 0;
      const problems: string[] = [];
      for (const job of chosen) {
        const result = await startRun(job.job_id);
        if (!result.ok) problems.push(`${job.company_name}: ${result.error}`);
        else if (result.status === "started") started++;
        else if (result.status === "paused") problems.push(`${job.company_name}: paused because someone there said no. Use Run agent on that job to override.`);
        else problems.push(`${job.company_name}: ${result.status === "closed" ? "this job just closed" : "couldn’t confirm it is still open"}`);
      }
      if (started) toast.success(`${started} ${started === 1 ? "run" : "runs"} started. Follow them in Activity.`);
      for (const problem of problems) toast.error(problem);
      setSelected(new Set());
    });

  const toggle = (id: string, on: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <>
      <div className="flex min-h-11 flex-wrap items-center gap-3 border-b py-1.5 text-sm">
        <Checkbox
          id="select-all-jobs"
          checked={allChosen ? true : chosen.length ? "indeterminate" : false}
          disabled={!selectable.length}
          onCheckedChange={(on) =>
            setSelected(on === true ? new Set(selectable.map((j) => j.job_id)) : new Set())
          }
        />
        <label htmlFor="select-all-jobs">
          {chosen.length ? <span className="num">{chosen.length} selected</span> : "Select all"}
        </label>
        {chosen.length ? (
          <>
            <Button
              size="sm"
              className="ml-auto"
              disabled={starting || chosen.length > runsLeft}
              onClick={runSelected}
            >
              <Play aria-hidden />
              Run agent on selected
            </Button>
            {chosen.length > runsLeft ? (
              <p className="w-full text-right text-destructive-text" role="status">
                You have <span className="num">{runsLeft}</span> runs left today.
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <ul>
        {jobs.map((job) => {
          const matched = new Set(job.matched_skills);
          const years = experience(job);
          const reason = job.already_run
            ? "You’ve already run this job"
            : runsLeft <= 0
              ? "No runs left today"
              : null;
          return (
            <li key={job.job_id} className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b py-4">
              <Checkbox
                className="mt-1"
                aria-label={`Select ${job.title} at ${job.company_name}`}
                disabled={job.already_run}
                checked={selected.has(job.job_id)}
                onCheckedChange={(on) => toggle(job.job_id, on === true)}
              />
              <span className="num w-11 shrink-0 text-base font-semibold">
                {job.score}%<span className="sr-only"> match</span>
              </span>
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="font-semibold break-words">{job.title}</h2>
                <p className="text-sm break-words">
                  {job.company_name} · {job.location_text}
                  {job.remote ? " · Remote" : ""}
                  {years ? <span className="num whitespace-nowrap"> · {years}</span> : null}
                  <time
                    dateTime={job.listed_at}
                    className="num whitespace-nowrap text-muted-foreground"
                    suppressHydrationWarning
                  >
                    {" · "}
                    {job.posted_at ? "" : "added "}
                    {formatDistanceToNowStrict(new Date(job.listed_at), { addSuffix: true })}
                  </time>
                  {Date.now() - new Date(job.listed_at).getTime() < 86_400_000 ? (
                    <Badge className="ml-2 align-middle" suppressHydrationWarning>
                      New
                    </Badge>
                  ) : null}
                </p>
                <VerifiedLive at={job.verified_at} />
                <ul aria-label="Skills" className="mt-2 flex flex-wrap gap-1">
                  {job.skills.map((skill) => (
                    <li key={skill}>
                      <Badge variant={matched.has(skill) ? "default" : "outline"}>
                        {skill}
                        {matched.has(skill) ? <span className="sr-only"> (matched)</span> : null}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="ml-auto flex flex-wrap justify-end gap-2">
                <KnownContactButton jobId={job.job_id} company={job.company_name} />
                <RefreshJobButton jobId={job.job_id} title={job.title} />
                {job.url ? (
                  <Button asChild variant="outline" size="sm">
                    <a href={job.url} target="_blank" rel="noopener noreferrer" onClick={() => track("job_viewed", { match_score: job.score, source: "feed" })}>
                      View job
                      <ArrowUpRight aria-hidden />
                    </a>
                  </Button>
                ) : null}
                {reason ? (
                  <Tooltip>
                    {/* The wrapper stays focusable so the reason can be read. */}
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className="rounded-lg">
                        <Button size="sm" variant={job.already_run ? "outline" : "default"} disabled>
                          {job.already_run ? "Already run" : "Run agent"}
                        </Button>
                        <span className="sr-only">{reason}</span>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{reason}</TooltipContent>
                  </Tooltip>
                ) : (
                  <RunJobButton jobId={job.job_id} />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
