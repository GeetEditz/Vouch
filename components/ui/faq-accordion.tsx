"use client";

/**
 * Ruled accordion, adapted from Vengeance UI's FaqAccordion (MIT):
 * design tokens, 150 ms motion, labelled regions, closed answers kept out of the tab order.
 */

import { Minus, Plus } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

export type FaqItem = { question: string; answer: React.ReactNode };

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();

  return (
    <ul className="overflow-hidden rounded-xl border bg-card">
      {items.map((item, index) => {
        const active = open === index;
        const Icon = active ? Minus : Plus;
        return (
          <li
            key={item.question}
            className={cn(
              "border-b border-l-4 last:border-b-0",
              active ? "border-l-primary" : "border-l-border",
            )}
          >
            <h3>
              <button
                type="button"
                id={`${id}-q${index}`}
                aria-expanded={active}
                aria-controls={`${id}-a${index}`}
                onClick={() => setOpen(active ? null : index)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm focus-visible:-outline-offset-2 hover:bg-muted",
                  active ? "font-semibold" : "font-medium",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {item.question}
              </button>
            </h3>
            <div
              id={`${id}-a${index}`}
              role="region"
              aria-labelledby={`${id}-q${index}`}
              inert={!active}
              className={cn(
                "grid transition-[grid-template-rows] duration-150",
                active ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <div className="space-y-2 pr-4 pb-4 pl-11 text-sm leading-relaxed">{item.answer}</div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
