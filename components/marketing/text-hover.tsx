"use client";

/* Aceternity UI's text hover effect, in black and white: the cursor lights the outline. */
import { useRef } from "react";

export function TextHover({ text }: { text: string }) {
  const light = useRef<SVGRadialGradientElement>(null);
  const shared = { x: "50%", y: "50%", textAnchor: "middle", dominantBaseline: "middle", strokeWidth: 0.5, fill: "transparent" } as const;
  // Arial: the page font has overlapping shapes that show when only outlined.
  const type = "text-7xl font-bold [font-family:Arial,Helvetica,sans-serif]";

  return (
    <svg
      aria-hidden
      viewBox="0 0 300 100"
      className="w-full max-w-5xl select-none"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        light.current?.setAttribute("cx", `${((event.clientX - box.left) / box.width) * 100}%`);
        light.current?.setAttribute("cy", `${((event.clientY - box.top) / box.height) * 100}%`);
      }}
    >
      <defs>
        <radialGradient id="vouch-light" ref={light} gradientUnits="userSpaceOnUse" cx="50%" cy="50%" r="25%">
          <stop offset="0%" stopColor="white" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>
      <text {...shared} stroke="#555" className={type}>
        {text}
      </text>
      <text {...shared} stroke="url(#vouch-light)" strokeWidth={0.9} className={type}>
        {text}
      </text>
    </svg>
  );
}
