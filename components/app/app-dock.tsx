"use client";

import { usePathname } from "next/navigation";

import { PRIMARY_NAV } from "@/components/app/nav-items";
import { FloatingDock } from "@/components/ui/floating-dock";

/** Main navigation, floating above the bottom edge. */
export function AppDock() {
  const pathname = usePathname();
  const items = PRIMARY_NAV.map(({ href, label, icon: Icon }) => ({
    href,
    title: label,
    icon: <Icon className="size-full" aria-hidden />,
    active: pathname === href || pathname.startsWith(`${href}/`),
  }));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] [&>nav]:pointer-events-auto">
      <FloatingDock items={items} />
    </div>
  );
}
