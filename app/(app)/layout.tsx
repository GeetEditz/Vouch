import { Identify } from "@/components/analytics/identify";
import { AgentDialogProvider } from "@/components/app/agent-dialog";
import { AppDock } from "@/components/app/app-dock";
import { AppHeader } from "@/components/app/app-header";
import { CommandPaletteProvider } from "@/components/app/command-palette";
import { RealtimeRefresh } from "@/components/app/realtime-refresh";
import { UiProviders } from "@/components/app/ui-providers";
import { analyticsEnabled } from "@/lib/analytics/config";
import { personProps } from "@/lib/analytics/person";
import { getShellData } from "@/lib/data/shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const data = await getShellData();
  const person = analyticsEnabled() ? await personProps() : null;

  return (
    <UiProviders>
      {person ? <Identify userId={data.user.id} person={person} /> : null}
      <AgentDialogProvider>
        <CommandPaletteProvider>
          <a
            href="#content"
            className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Skip to content
          </a>
          <AppHeader data={data} />
          <main id="content" className="mx-auto w-full max-w-[1200px] px-4 pt-6 pb-28 md:px-8 md:pt-8">
            {children}
          </main>
          <AppDock />
        </CommandPaletteProvider>
        <RealtimeRefresh userId={data.user.id} />
      </AgentDialogProvider>
    </UiProviders>
  );
}
