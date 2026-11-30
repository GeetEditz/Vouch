import { Play } from "lucide-react";
import Link from "next/link";

import { AccountMenu } from "@/components/app/account-menu";
import { RunAgentButton } from "@/components/app/agent-dialog";
import { AutopilotPill } from "@/components/app/autopilot-pill";
import { PaletteButton } from "@/components/app/command-palette";
import { NotificationBell } from "@/components/app/notification-bell";
import { RunsMeter } from "@/components/app/runs-meter";
import { Wordmark } from "@/components/app/wordmark";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { ShellData } from "@/lib/data/shell";

export function AppHeader({ data }: { data: ShellData }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-2 px-4 sm:gap-3 md:px-8">
        <Wordmark href="/dashboard" />
        <Badge
          asChild
          variant={data.plan.expired ? "destructive" : "outline"}
          // An expired plan must be visible on phones too.
          className={data.plan.expired ? undefined : "hidden sm:inline-flex"}
        >
          <Link href="/upgrade">{data.plan.expired ? "Expired · Renew" : data.plan.name}</Link>
        </Badge>
        <PaletteButton />
        <div className="ml-auto flex items-center gap-1 sm:gap-3">
          <RunsMeter runs={data.runs} expired={data.plan.expired} />
          <AutopilotPill autopilot={data.autopilot} expired={data.plan.expired} />
          <RunAgentButton size="sm" aria-label="Run agent">
            <Play aria-hidden />
            <span className="hidden sm:inline">Run agent</span>
          </RunAgentButton>
          <ThemeToggle className="hidden sm:inline-flex" />
          <NotificationBell items={data.notifications} unreadCount={data.unreadCount} />
          <AccountMenu user={data.user} />
        </div>
      </div>
    </header>
  );
}
