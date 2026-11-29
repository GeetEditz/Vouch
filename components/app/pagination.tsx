import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function Pagination({
  page,
  pageSize,
  total,
  href,
}: {
  page: number;
  pageSize: number;
  total: number;
  href: (page: number) => string;
}) {
  if (total <= pageSize) return null;
  const pages = Math.ceil(total / pageSize);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const arrow = (target: number, label: string, icon: React.ReactNode) =>
    target >= 1 && target <= pages ? (
      <Button asChild variant="outline" size="icon-sm">
        <Link href={href(target)} aria-label={label}>
          {icon}
        </Link>
      </Button>
    ) : (
      <Button variant="outline" size="icon-sm" disabled aria-label={label}>
        {icon}
      </Button>
    );

  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-4 text-sm">
      <p className="num text-muted-foreground">
        {from}–{to} of {total}
      </p>
      <div className="flex gap-2">
        {arrow(page - 1, "Previous page", <ChevronLeft aria-hidden />)}
        {arrow(page + 1, "Next page", <ChevronRight aria-hidden />)}
      </div>
    </nav>
  );
}
