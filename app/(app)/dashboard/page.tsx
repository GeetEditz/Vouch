import { Play } from "lucide-react";
import type { Metadata } from "next";

import { RunAgentButton } from "@/components/app/agent-dialog";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { getProfile } from "@/lib/data/shell";
import { greeting } from "@/lib/dates";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const profile = await getProfile();
  const firstName = profile.full_name.split(" ")[0];
  const hello = greeting(new Date(), profile.timezone);

  return (
    <>
      <PageHeader title={firstName ? `${hello}, ${firstName}` : hello} />
      <EmptyState
        icon={Play}
        message="Your Autopilot panel, matched jobs and recent runs will appear here."
        action={<RunAgentButton>Run agent on a job link</RunAgentButton>}
      />
    </>
  );
}
