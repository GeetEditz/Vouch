import { Sparkles } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Upgrade" };

export default function UpgradePage() {
  return <UnbuiltPage title="Upgrade" icon={Sparkles} message="Plan comparison will appear here." />;
}
