import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/app/empty-state";
import { NotificationList } from "@/components/app/notification-list";
import { PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import { getShellData } from "@/lib/data/shell";
import { pageNumber, param, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

import { MarkRead } from "./mark-read";

export const metadata: Metadata = { title: "Notifications" };

const PAGE_SIZE = 20;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = pageNumber(param(await searchParams, "page"));
  const supabase = await createClient();
  const start = (page - 1) * PAGE_SIZE;
  const [list, shell] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, type, title, body, link, read_at, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(start, start + PAGE_SIZE - 1),
    getShellData(),
  ]);
  if (list.error && list.error.code !== "PGRST103") throw new Error("Couldn't load notifications.");
  const items = list.data ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications">{shell.unreadCount ? <MarkRead /> : null}</PageHeader>
      {items.length ? (
        <>
          <div className="overflow-hidden rounded-xl border bg-card">
            <NotificationList items={items} />
          </div>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={list.count ?? 0}
            href={(p) => (p === 1 ? "/notifications" : `/notifications?page=${p}`)}
          />
        </>
      ) : (
        <EmptyState
          icon={Bell}
          message="No notifications yet."
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">Back to Today</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
