"use client";

/**
 * Floating dock, adapted from Aceternity UI (https://ui.aceternity.com/components/floating-dock).
 * Changes for Vouch: design tokens instead of grays, structured corners, client-side
 * links with a current-page state, labels on keyboard focus, reduced-motion support,
 * and a mobile bar that keeps every destination visible.
 * Position it from the outside.
 */

import {
  AnimatePresence,
  MotionValue,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

export type DockItem = {
  title: string;
  icon: React.ReactNode;
  href: string;
  active?: boolean;
};

export const FloatingDock = ({
  items,
  desktopClassName,
  mobileClassName,
  label = "Main",
}: {
  items: DockItem[];
  desktopClassName?: string;
  mobileClassName?: string;
  label?: string;
}) => (
  <>
    <FloatingDockDesktop items={items} label={label} className={desktopClassName} />
    <FloatingDockMobile items={items} label={label} className={mobileClassName} />
  </>
);

const FloatingDockMobile = ({
  items,
  label,
  className,
}: {
  items: DockItem[];
  label: string;
  className?: string;
}) => (
  <nav
    aria-label={label}
    className={cn("flex w-full gap-1 rounded-xl border bg-card p-1 shadow-lg md:hidden", className)}
  >
    {items.map((item) => (
      <Link
        key={item.title}
        href={item.href}
        aria-current={item.active ? "page" : undefined}
        className={cn(
          "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[11px]",
          item.active && "bg-primary font-medium text-primary-foreground",
        )}
      >
        <span className="size-4">{item.icon}</span>
        <span className="max-w-full truncate">{item.title}</span>
      </Link>
    ))}
  </nav>
);

const FloatingDockDesktop = ({
  items,
  label,
  className,
}: {
  items: DockItem[];
  label: string;
  className?: string;
}) => {
  const mouseX = useMotionValue(Infinity);
  return (
    <motion.nav
      aria-label={label}
      onMouseMove={(e) => mouseX.set(e.clientX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className={cn(
        "hidden h-14 items-end gap-2 rounded-xl border bg-card px-2 pb-2 shadow-lg md:flex",
        className,
      )}
    >
      {items.map((item) => (
        <IconContainer mouseX={mouseX} key={item.title} {...item} />
      ))}
    </motion.nav>
  );
};

const SPRING = { mass: 0.1, stiffness: 170, damping: 15 };

function IconContainer({
  mouseX,
  title,
  icon,
  href,
  active,
}: DockItem & { mouseX: MotionValue<number> }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const [labelled, setLabelled] = useState(false);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });
  const peak = still ? 40 : 58;
  const size = useSpring(useTransform(distance, [-120, 0, 120], [40, peak, 40]), SPRING);
  const iconSize = useSpring(useTransform(distance, [-120, 0, 120], [18, still ? 18 : 26, 18]), SPRING);

  return (
    <Link
      href={href}
      aria-label={title}
      aria-current={active ? "page" : undefined}
      onMouseEnter={() => setLabelled(true)}
      onMouseLeave={() => setLabelled(false)}
      onFocus={() => setLabelled(true)}
      onBlur={() => setLabelled(false)}
      className="rounded-lg"
    >
      <motion.div
        ref={ref}
        style={{ width: size, height: size }}
        className={cn(
          "relative flex items-center justify-center rounded-lg border",
          active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
        )}
      >
        <AnimatePresence>
          {labelled && (
            <motion.span
              aria-hidden
              initial={{ opacity: 0, y: 4, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 2, x: "-50%" }}
              transition={{ duration: 0.15 }}
              className="absolute -top-8 left-1/2 w-max rounded-md bg-foreground px-2 py-1 text-xs text-background"
            >
              {title}
            </motion.span>
          )}
        </AnimatePresence>
        <motion.span style={{ width: iconSize, height: iconSize }} className="flex">
          {icon}
        </motion.span>
      </motion.div>
    </Link>
  );
}
