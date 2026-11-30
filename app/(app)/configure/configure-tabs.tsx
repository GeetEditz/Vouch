"use client";

import { useEffect, useRef, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ConfigureSection = { key: string; label: string; content: React.ReactNode };

/**
 * Every tab stays mounted so unsaved edits survive switching between them.
 * The URL follows the tab without a server round trip.
 */
export function ConfigureTabs({
  sections,
  initial,
}: {
  sections: ConfigureSection[];
  initial: string;
}) {
  const [tab, setTab] = useState(initial);
  const strip = useRef<HTMLDivElement>(null);

  // A linked or newly chosen tab may be off to the side on narrow screens.
  useEffect(() => {
    strip.current
      ?.querySelector('[role="tab"][data-state="active"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab]);

  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        setTab(next);
        window.history.replaceState(null, "", `/configure?tab=${next}`);
      }}
    >
      <div ref={strip} className="overflow-x-auto overflow-y-hidden border-b">
        <TabsList variant="line" className="w-max">
          {sections.map((section) => (
            <TabsTrigger key={section.key} value={section.key} className="px-3 group-data-[orientation=horizontal]/tabs:after:bottom-0">
              {section.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {sections.map((section) => (
        <TabsContent
          key={section.key}
          value={section.key}
          forceMount
          className="pt-6 data-[state=inactive]:hidden"
        >
          <div className={section.key === "templates" ? undefined : "max-w-2xl"}>{section.content}</div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
