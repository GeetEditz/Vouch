import Link from "next/link";

import { cn } from "@/lib/utils";

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("rounded-sm text-lg font-bold tracking-[-0.03em]", className)}
      translate="no"
    >
      Vouch
    </Link>
  );
}
