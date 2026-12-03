import Link from "next/link";

import { requireAdmin } from "@/lib/admin";

const PAGES = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/queue", "Email queue"],
  ["/admin/boards", "Job boards"],
  ["/admin/ingest", "Ingestion"],
  ["/admin/rules-misses", "Rules misses"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <nav aria-label="Admin" className="mb-6 flex flex-wrap gap-4 border-b pb-3 text-sm">
        {PAGES.map(([href, label]) => (
          <Link key={href} href={href} className="underline-offset-4 hover:underline">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
