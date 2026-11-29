import { SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

import { StopEverything } from "./stop-everything";

export const metadata: Metadata = { title: "Configure" };

export default function ConfigurePage() {
  return (
    <>
      <PageHeader title="Configure" />
      <EmptyState
        icon={SlidersHorizontal}
        message="Autopilot, templates, connected accounts and sending rules will be set here."
      />
      <StopEverything />
    </>
  );
}
