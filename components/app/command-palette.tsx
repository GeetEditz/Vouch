"use client";

import { Link2, Search, SunMoon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { createContext, use, useEffect, useState } from "react";

import { useAgentDialog } from "@/components/app/agent-dialog";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/components/app/nav-items";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

const OpenPaletteContext = createContext<(() => void) | null>(null);

export function CommandPaletteProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [openPalette] = useState(() => () => setOpen(true));
  const router = useRouter();
  const agent = useAgentDialog();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const select = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <OpenPaletteContext value={openPalette}>
      {children}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Command palette"
        description="Search pages and actions"
      >
        <CommandInput placeholder="Search pages and actions…" />
        <CommandList>
          <CommandEmpty>No matches.</CommandEmpty>
          <CommandGroup heading="Actions">
            <CommandItem onSelect={select(() => agent.open())}>
              <Link2 aria-hidden />
              Paste job link and run agent
            </CommandItem>
            <CommandItem
              onSelect={select(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
            >
              <SunMoon aria-hidden />
              Toggle theme
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Go to">
            {[...PRIMARY_NAV, ...SECONDARY_NAV].map(({ href, label, icon: Icon }) => (
              <CommandItem key={href} onSelect={select(() => router.push(href))}>
                <Icon aria-hidden />
                {label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </OpenPaletteContext>
  );
}

/** Makes the shortcut discoverable. */
export function PaletteButton() {
  const open = use(OpenPaletteContext);
  return (
    <button
      type="button"
      onClick={() => open?.()}
      className="ml-2 hidden h-8 w-56 items-center gap-2 rounded-lg border px-2.5 text-sm text-muted-foreground hover:text-foreground lg:flex"
    >
      <Search className="size-4" aria-hidden />
      Search…
      <kbd className="num ml-auto rounded-sm border px-1 text-xs">Ctrl K</kbd>
    </button>
  );
}
