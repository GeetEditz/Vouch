"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const HOLD_KEYS = new Set([" ", "Enter"]);

/**
 * Press-and-hold behaviour for pointer and keyboard. A timer decides when the hold
 * is long enough, so dropped animation frames can't change how long it takes.
 */
export function useHold({
  onComplete,
  durationMs,
  disabled = false,
}: {
  onComplete: () => void;
  durationMs: number;
  disabled?: boolean;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const release = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  }, []);

  const press = useCallback(() => {
    if (disabled || timer.current !== undefined) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      release();
      onComplete();
    }, durationMs);
  }, [disabled, durationMs, onComplete, release]);

  useEffect(() => release, [release]);

  return {
    holding,
    handlers: {
      onPointerDown: (event: React.PointerEvent) => {
        if (event.button === 0) press();
      },
      onPointerUp: release,
      onPointerLeave: release,
      onPointerCancel: release,
      onBlur: release,
      onKeyDown: (event: React.KeyboardEvent) => {
        if (!HOLD_KEYS.has(event.key)) return;
        event.preventDefault();
        if (!event.repeat) press();
      },
      onKeyUp: (event: React.KeyboardEvent) => {
        if (HOLD_KEYS.has(event.key)) release();
      },
      onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    },
  };
}
