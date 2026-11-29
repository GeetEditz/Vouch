import { Briefcase } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return <UnbuiltPage title="Jobs" icon={Briefcase} message="Jobs matched to your resume will appear here." />;
}
