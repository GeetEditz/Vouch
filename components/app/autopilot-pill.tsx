"use client";

import { Pause, Play, Zap, ZapOff } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { setAutopilotPaused } from "@/app/actions/autopilot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ShellData } from "@/lib/data/shell";

export function AutopilotPill({
  autopilot,
  expired,
}: {
  autopilot: ShellData["autopilot"];
  expired: boolean;
}) {
  const [paused, setOptimisticPaused] = useOptimistic(autopilot.paused);
  const [pending, startTransition] = useTransition();

  if (expired) {
    return (
      <Badge asChild variant="destructive" className="h-8 px-2.5">
        <Link href="/upgrade">
          <Pause aria-hidden />
          <span className="hidden sm:inline">Paused · plan expired</span>
          <span className="sm:hidden">Expired</span>
        </Link>
      </Badge>
    );
  }

  if (!paused && autopilot.mode === "manual") {
    return (
      <Badge asChild variant="outline" className="h-8 px-2.5">
        <Link href="/configure">
          <ZapOff aria-hidden />
          <span className="hidden sm:inline">Autopilot off</span>
          <span className="sr-only sm:hidden">Autopilot off</span>
        </Link>
      </Badge>
    );
  }

  const toggle = () =>
    startTransition(async () => {
      const next = !paused;
      setOptimisticPaused(next);
      const result = await setAutopilotPaused(next);
      if (result.ok) toast.success(next ? "Autopilot paused" : "Autopilot resumed");
      else toast.error(result.error);
    });

  const action = paused ? "Resume Autopilot" : "Pause Autopilot";

  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant={paused ? "outline" : "default"}
            className="h-8 px-2.5"
            tabIndex={0}
            role="status"
          >
            {paused ? <Pause aria-hidden /> : <Zap aria-hidden />}
            <span className="hidden sm:inline">{paused ? "Paused" : "Autopilot on"}</span>
            <span className="sr-only sm:hidden">{paused ? "Paused" : "Autopilot on"}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          {paused
            ? (autopilot.pauseReason ?? "Nothing new will run or send")
            : "Picks jobs and sends referral requests for you"}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" onClick={toggle} disabled={pending} aria-label={action}>
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{action}</TooltipContent>
      </Tooltip>
    </div>
  );
}
