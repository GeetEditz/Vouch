import { Activity } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Job Referral Activity" };

export default function ActivityPage() {
  return <UnbuiltPage title="Job Referral Activity" icon={Activity} message="Every run, draft, follow-up and reply will be listed here." />;
}
