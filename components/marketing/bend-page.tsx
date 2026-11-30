"use client";

/*
 * The cube-edge scroll, only where the browser can draw it. Everywhere else the
 * page is left alone, so it keeps ordinary window scrolling.
 */
import { useSyncExternalStore, type ReactNode } from "react";

import { Bend, supportsHtmlInCanvas } from "@/components/marketing/bend";

const never = () => () => {};

export function BendPage({ children }: { children: ReactNode }) {
  const supported = useSyncExternalStore(never, supportsHtmlInCanvas, () => false);
  if (!supported) return children;

  return (
    <Bend
      className="h-dvh bg-black"
      direction="in"
      angle={80}
      zone={240}
      rounding={150}
      fade={0.2}
      blur={0.3}
      momentum={0.35}
      top
      bottom
      tilt={0.5}
      tumble={0.5}
      perspective={700}
      ease={240}
      smoothing={0.1}
    >
      {children}
    </Bend>
  );
}
