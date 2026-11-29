import { SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Configure" };

export default function ConfigurePage() {
  return <UnbuiltPage title="Configure" icon={SlidersHorizontal} message="Autopilot, templates, connected accounts and sending rules will be set here." />;
}
