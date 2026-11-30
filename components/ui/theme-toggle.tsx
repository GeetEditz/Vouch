"use client";

/**
 * Sun/moon morph from Skiper UI's free theme toggle (skiper4, ThemeToggleButton2),
 * https://skiper-ui.com, itself adapted from toggles.dev by Alfie Jones.
 * Skiper's free licence requires this attribution.
 * Changes: wired to next-themes, labelled, sized and coloured by the design tokens.
 */

import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "next-themes";
import { useId, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const subscribe = () => () => {};

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  // The server doesn't know the theme; render the light icon until hydrated.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const isDark = hydrated && resolvedTheme === "dark";
  const clip = useId();
  const still = useReducedMotion();
  const transition = { ease: "easeInOut" as const, duration: still ? 0 : 0.3 };

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={className}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      <svg viewBox="0 0 32 32" fill="currentColor" strokeLinecap="round" className="size-5" aria-hidden>
        <clipPath id={clip}>
          <motion.path
            initial={false}
            animate={{ y: isDark ? 10 : 0, x: isDark ? -12 : 0 }}
            transition={transition}
            d="M0-5h30a1 1 0 0 0 9 13v24H0Z"
          />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <motion.circle initial={false} animate={{ r: isDark ? 10 : 8 }} transition={transition} cx="16" cy="16" r="8" />
          <motion.g
            initial={false}
            animate={{ rotate: isDark ? -100 : 0, scale: isDark ? 0.5 : 1, opacity: isDark ? 0 : 1 }}
            transition={transition}
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M16 5.5v-4" />
            <path d="M16 30.5v-4" />
            <path d="M1.5 16h4" />
            <path d="M26.5 16h4" />
            <path d="m23.4 8.6 2.8-2.8" />
            <path d="m5.7 26.3 2.9-2.9" />
            <path d="m5.8 5.8 2.8 2.8" />
            <path d="m23.4 23.4 2.9 2.9" />
          </motion.g>
        </g>
      </svg>
    </Button>
  );
}
