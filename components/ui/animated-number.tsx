"use client";

/**
 * Rolling digits, adapted from Vengeance UI's AnimatedNumber (MIT).
 * Screen readers get the plain value; the digit strips are hidden from them.
 */

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

const DIGITS = Array.from({ length: 10 }, (_, n) => n);

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const still = useReducedMotion();
  const digits = String(value).split("");

  return (
    <span className={cn("num inline-flex leading-6", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex h-6 overflow-hidden">
        {digits.map((digit, index) => (
          // Keyed from the right so the ones column stays the ones column.
          <motion.span
            key={digits.length - index}
            className="flex flex-col"
            initial={false}
            animate={{ y: `${-Number(digit) * 1.5}rem` }}
            transition={still ? { duration: 0 } : { duration: 0.3, ease: "easeOut" }}
          >
            {DIGITS.map((n) => (
              <span key={n} className="h-6">
                {n}
              </span>
            ))}
          </motion.span>
        ))}
      </span>
    </span>
  );
}
