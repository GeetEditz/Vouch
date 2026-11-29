"use client";

import { CheckCheck } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { markAllNotificationsRead } from "@/app/actions/notifications";
import { Button } from "@/components/ui/button";

export function MarkRead() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await markAllNotificationsRead();
          if (result.ok) toast.success("Marked all as read");
          else toast.error(result.error);
        })
      }
    >
      <CheckCheck aria-hidden />
      Mark all read
    </Button>
  );
}
