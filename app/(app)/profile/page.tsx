import { User } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return <UnbuiltPage title="Profile" icon={User} message="Your resume and talent details will live here." />;
}
