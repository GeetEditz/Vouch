"use client";

import { Progress } from "radix-ui";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { useHold } from "@/lib/hooks/use-hold";

/** A button that acts only after being held down, for actions that can't be undone. */
export function HoldToConfirm({
  label,
  onConfirm,
  disabled,
  holdMs = 1500,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  holdMs?: number;
}) {
  const hint = useId();
  const { holding, handlers } = useHold({ onComplete: onConfirm, durationMs: holdMs, disabled });

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        aria-describedby={hint}
        className="relative w-full touch-none overflow-hidden border-destructive select-none"
        {...handlers}
      >
        <Progress.Root asChild value={holding ? 100 : 0} aria-hidden>
          <span className="absolute inset-0">
            <Progress.Indicator asChild>
              <span
                className="absolute inset-0 origin-left bg-destructive/30 transition-transform ease-linear"
                style={{
                  transform: `scaleX(${holding ? 1 : 0})`,
                  transitionDuration: `${holding ? holdMs : 150}ms`,
                }}
              />
            </Progress.Indicator>
          </span>
        </Progress.Root>
        <span className="relative">{holding ? "Keep holding…" : label}</span>
      </Button>
      <p id={hint} className="text-center text-xs text-muted-foreground">
        Press and hold for {holdMs / 1000} seconds.
      </p>
    </div>
  );
}
