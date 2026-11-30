/**
 * Adapted from ObsidianUI's InteractiveHoverButton (MIT): a link rather than a
 * button, structured corners, keyboard focus gets the same effect as hover.
 * CSS only, so the landing page ships no extra JavaScript for it.
 */

import { ArrowRight } from "@/components/marketing/arrow-right";
import { cn } from "@/lib/utils";

export function InteractiveHoverLink({
  href,
  children,
  className,
}: {
  href: string;
  children: string;
  className?: string;
}) {
  return (
    // A plain link: see components/marketing/arrow-right.tsx.
    <a
      href={href}
      className={cn(
        "group relative inline-flex h-11 min-w-44 items-center overflow-hidden rounded-lg border border-primary bg-background px-6 text-sm font-semibold",
        className,
      )}
    >
      <span className="flex items-center gap-3">
        <span
          aria-hidden
          className="size-2 rounded-full bg-primary transition-transform duration-300 group-hover:scale-[60] group-focus-visible:scale-[60]"
        />
        <span className="transition duration-150 group-hover:translate-x-6 group-hover:opacity-0 group-focus-visible:translate-x-6 group-focus-visible:opacity-0">
          {children}
        </span>
      </span>
      <span
        aria-hidden
        className="absolute inset-0 flex translate-x-6 items-center justify-center gap-2 text-primary-foreground opacity-0 transition duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
      >
        {children}
        <ArrowRight className="size-4" />
      </span>
    </a>
  );
}
