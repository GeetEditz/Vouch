"use client";

import Link from "next/link";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ShellData } from "@/lib/data/shell";
import { RUN_STATUS_LABELS } from "@/lib/run-status";
import { cn } from "@/lib/utils";

/** One tick per run the plan allows today. Opens today's runs. */
export function RunsMeter({ runs, expired }: { runs: ShellData["runs"]; expired: boolean }) {
  const [open, setOpen] = useState(false);
  const { used, limit, today, timezone } = runs;
  const left = Math.max(limit - used, 0);
  const close = () => setOpen(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-8 shrink-0 items-center gap-2 rounded-lg px-2 text-sm hover:bg-accent data-[state=open]:bg-accent"
        >
          <span className="hidden gap-0.5 sm:flex" aria-hidden>
            {Array.from({ length: limit }, (_, index) => (
              <span
                key={index}
                className={cn("h-3.5 w-[3px]", index < used ? "bg-primary" : "bg-muted-foreground/25")}
              />
            ))}
          </span>
          <span className="num whitespace-nowrap">
            {used}/{limit}
          </span>
          <span className="hidden text-muted-foreground md:inline">runs today</span>
          <span className="sr-only md:hidden">daily referral runs used</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] p-0">
        <div className="border-b px-4 py-3">
          <p className="text-sm font-semibold">
            {expired ? (
              "Your plan has expired"
            ) : (
              <>
                <span className="num">{left}</span> {left === 1 ? "run" : "runs"} left today
              </>
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {expired ? "Renew to run the agent again." : `Resets at midnight, ${timezone}`}
          </p>
        </div>

        {today.length ? (
          <ul className="max-h-64 divide-y overflow-y-auto overscroll-contain">
            {today.map((run) => (
              <li key={run.id} className="px-4 py-2.5 text-sm">
                <p className="truncate font-medium">{run.jobs?.title}</p>
                <p className="flex justify-between gap-2 text-muted-foreground">
                  <span className="truncate">{run.jobs?.companies?.name}</span>
                  <span className="shrink-0">
                    {RUN_STATUS_LABELS[run.status]} · {run.trigger === "auto" ? "Auto" : "You"}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No runs yet today.</p>
        )}

        <div className="flex divide-x border-t text-sm font-medium">
          <Link href="/activity" onClick={close} className="flex-1 py-2.5 text-center hover:bg-muted">
            All activity
          </Link>
          <Link href="/upgrade" onClick={close} className="flex-1 py-2.5 text-center hover:bg-muted">
            {expired ? "Renew plan" : "Get more runs"}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
