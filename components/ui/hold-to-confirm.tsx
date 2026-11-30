"use client";

/**
 * Press-and-hold confirmation, adapted from atomix/ui's HoldToDelete.
 * Added: Space/Enter holding for keyboard users, tokens, no spring or scale.
 * A timer decides when the hold is long enough; the fill is only decoration, so
 * dropped animation frames can't change how long you have to hold.
 */

import { useEffect, useRef, useState } from "react";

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
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const cancel = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };

  const start = () => {
    if (disabled || timer.current !== undefined) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      cancel();
      onConfirm();
    }, holdMs);
  };

  const isHoldKey = (key: string) => key === " " || key === "Enter";

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(event) => {
        if (event.button === 0) start();
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        if (!isHoldKey(event.key)) return;
        event.preventDefault();
        if (!event.repeat) start();
      }}
      onKeyUp={(event) => {
        if (isHoldKey(event.key)) cancel();
      }}
      onBlur={cancel}
      onContextMenu={(event) => event.preventDefault()}
      className="relative h-9 w-full touch-none overflow-hidden rounded-lg border border-destructive px-4 text-sm font-medium select-none disabled:opacity-50"
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-left bg-destructive/30 transition-transform ease-linear"
        style={{
          transform: `scaleX(${holding ? 1 : 0})`,
          transitionDuration: `${holding ? holdMs : 150}ms`,
        }}
      />
      <span className="relative">{holding ? "Keep holding…" : label}</span>
    </button>
  );
}
