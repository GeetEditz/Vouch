import { Bell } from "lucide-react";
import type { Metadata } from "next";

import { UnbuiltPage } from "@/components/app/unbuilt-page";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return <UnbuiltPage title="Notifications" icon={Bell} message="Your full notification history will appear here." />;
}
