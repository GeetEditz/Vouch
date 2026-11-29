import { Link2, Play } from "lucide-react";

import { RunAgentButton } from "@/components/app/agent-dialog";
import { AutopilotPill } from "@/components/app/autopilot-pill";
import { NotificationBell } from "@/components/app/notification-bell";
import { RunsMeter } from "@/components/app/runs-meter";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { ShellData } from "@/lib/data/shell";

export function TopBar({ data }: { data: ShellData }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4 sm:gap-3 md:px-8">
      <SidebarTrigger className="-ml-2 md:hidden" />
      <RunsMeter used={data.runs.used} limit={data.runs.limit} />
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <AutopilotPill autopilot={data.autopilot} expired={data.plan.expired} />
        <RunAgentButton variant="ghost" size="sm" className="hidden lg:inline-flex">
          <Link2 aria-hidden />
          Paste job link
        </RunAgentButton>
        <RunAgentButton size="sm" aria-label="Run agent">
          <Play aria-hidden />
          <span className="hidden sm:inline">Run agent</span>
        </RunAgentButton>
        <NotificationBell items={data.notifications} unreadCount={data.unreadCount} />
      </div>
    </header>
  );
}
