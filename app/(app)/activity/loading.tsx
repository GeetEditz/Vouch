import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Loading activity…</span>
      <Skeleton className="h-8 w-64 max-w-full" />
      <Skeleton className="mt-6 h-9 w-full" />
      <Skeleton className="mt-4 h-9 w-full" />
      <div className="mt-4 divide-y rounded-xl border bg-card">
        {Array.from({ length: 8 }, (_, row) => (
          <div key={row} className="p-3">
            <Skeleton className="h-5 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
