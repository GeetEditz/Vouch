"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { markAllNotificationsRead } from "@/app/actions/notifications";
import { NotificationList } from "@/components/app/notification-list";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ShellData } from "@/lib/data/shell";

export function NotificationBell({
  items,
  unreadCount,
}: {
  items: ShellData["notifications"];
  unreadCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const markRead = () =>
    startTransition(async () => {
      const result = await markAllNotificationsRead();
      if (result.ok) toast.success("Marked all as read");
      else toast.error(result.error);
    });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative"
          aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        >
          <Bell aria-hidden />
          {unreadCount > 0 ? (
            <span className="absolute top-1 right-1 size-2 rounded-full bg-primary ring-2 ring-background" />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex h-11 items-center justify-between border-b px-4">
          <p className="text-sm font-semibold">Notifications</p>
          {unreadCount > 0 ? (
            <Button variant="ghost" size="xs" onClick={markRead} disabled={pending}>
              Mark all read
            </Button>
          ) : null}
        </div>
        <div className="max-h-96 overflow-y-auto overscroll-contain">
          {items.length ? (
            <NotificationList items={items} onNavigate={() => setOpen(false)} />
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You’re all caught up.</p>
          )}
        </div>
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="block border-t px-4 py-2.5 text-center text-sm font-medium hover:bg-muted"
        >
          View all
        </Link>
      </PopoverContent>
    </Popover>
  );
}
