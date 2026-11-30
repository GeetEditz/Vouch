"use client";

import { formatDistanceToNowStrict } from "date-fns";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Gauge,
  Mail,
  MailX,
  PauseCircle,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import type { ShellData } from "@/lib/data/shell";
import { cn } from "@/lib/utils";

type Item = ShellData["notifications"][number];

const ICONS: Record<Item["type"], LucideIcon> = {
  reply_received: Mail,
  needs_you: AlertCircle,
  run_completed: CheckCircle2,
  run_failed: AlertCircle,
  gmail_expired: MailX,
  daily_limit: Gauge,
  autopilot_paused: PauseCircle,
  drafts_expiring: Clock,
  daily_digest: Bell,
  admin_alert: AlertCircle,
};

const URGENT: ReadonlySet<Item["type"]> = new Set(["needs_you", "run_failed", "gmail_expired"]);

export function NotificationList({
  items,
  onNavigate,
}: {
  items: Item[];
  onNavigate?: () => void;
}) {
  return (
    <ul className="divide-y">
      {items.map((item) => {
        const Icon = ICONS[item.type];
        const content = (
          <>
            <Icon
              className={cn("mt-0.5 size-4 shrink-0", URGENT.has(item.type) && "text-destructive-text")}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm", !item.read_at && "font-semibold")}>
                {item.title}
              </span>
              {item.body ? (
                <span className="line-clamp-2 block text-sm text-muted-foreground">{item.body}</span>
              ) : null}
              <time
                dateTime={item.created_at}
                className="num block text-xs text-muted-foreground"
                suppressHydrationWarning
              >
                {formatDistanceToNowStrict(new Date(item.created_at), { addSuffix: true })}
              </time>
            </span>
            {!item.read_at ? (
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
                <span className="sr-only">Unread</span>
              </span>
            ) : null}
          </>
        );
        return (
          <li key={item.id}>
            {item.link ? (
              <Link href={item.link} onClick={onNavigate} className="flex gap-3 px-4 py-3 hover:bg-muted">
                {content}
              </Link>
            ) : (
              <div className="flex gap-3 px-4 py-3">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
