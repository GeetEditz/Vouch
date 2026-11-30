import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Loading jobs…</span>
      <Skeleton className="h-8 w-24" />
      <Skeleton className="mt-6 h-9 w-full" />
      <Skeleton className="mt-3 h-9 w-full" />
      <ul className="mt-6">
        {Array.from({ length: 5 }, (_, row) => (
          <li key={row} className="flex gap-3 border-b py-4">
            <Skeleton className="size-5" />
            <Skeleton className="h-6 w-11" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-5 w-40" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
