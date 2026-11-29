"use client";

import { useTheme } from "next-themes";
import { Toaster } from "sonner";

import { TooltipProvider } from "@/components/ui/tooltip";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      // Clear the floating dock.
      offset={{ bottom: 88, right: 16 }}
      mobileOffset={{ bottom: 88 }}
      toastOptions={{
        style: {
          background: "var(--popover)",
          color: "var(--popover-foreground)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow-md)",
          fontFamily: "var(--font-geist-sans)",
        },
      }}
    />
  );
}

/** Toasts and tooltips for interactive pages. Left off the landing page on purpose. */
export function UiProviders({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={150}>
      {children}
      <ThemedToaster />
    </TooltipProvider>
  );
}
