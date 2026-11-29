import { AgentDialogProvider } from "@/components/app/agent-dialog";
import { AppSidebar } from "@/components/app/app-sidebar";
import { CommandPalette } from "@/components/app/command-palette";
import { RealtimeRefresh } from "@/components/app/realtime-refresh";
import { TopBar } from "@/components/app/top-bar";
import { UiProviders } from "@/components/app/ui-providers";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getShellData } from "@/lib/data/shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const data = await getShellData();

  return (
    <UiProviders>
      <AgentDialogProvider>
        <a
          href="#content"
          className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <SidebarProvider>
          <AppSidebar user={data.user} plan={data.plan} />
          <SidebarInset className="min-w-0">
            <TopBar data={data} />
            <div id="content" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8">
              {children}
            </div>
          </SidebarInset>
        </SidebarProvider>
        <CommandPalette />
        <RealtimeRefresh userId={data.user.id} />
      </AgentDialogProvider>
    </UiProviders>
  );
}
