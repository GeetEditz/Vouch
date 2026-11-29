import { CircleHelp } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Help" };

export default function HelpPage() {
  return <UnbuiltPage title="Help" icon={CircleHelp} message="Answers about runs, contacts, privacy and stopping the agent will be here." />;
}
