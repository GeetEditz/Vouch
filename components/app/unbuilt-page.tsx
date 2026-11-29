import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";

/** Placeholder until the page is built in Phase 2. */
export function UnbuiltPage({
  title,
  icon,
  message,
}: {
  title: string;
  icon: LucideIcon;
  message: string;
}) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState
        icon={icon}
        message={message}
        action={
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        }
      />
    </>
  );
}
