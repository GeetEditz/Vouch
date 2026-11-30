"use client";

import { ArrowRight, Link2 } from "lucide-react";
import { useState } from "react";

import { useAgentDialog } from "@/components/app/agent-dialog";
import { Button } from "@/components/ui/button";

/** One-line entry point for pasting a job link. */
export function CommandLine() {
  const agent = useAgentDialog();
  const [url, setUrl] = useState("");

  return (
    <form
      className="flex items-center gap-2 rounded-xl border border-field bg-card py-1.5 pr-1.5 pl-3 focus-within:border-primary"
      onSubmit={(event) => {
        event.preventDefault();
        agent.open(url.trim());
      }}
    >
      <Link2 className="size-4 shrink-0" aria-hidden />
      <label htmlFor="quick-job-url" className="sr-only">
        Job link
      </label>
      <input
        id="quick-job-url"
        name="url"
        type="url"
        autoComplete="off"
        spellCheck={false}
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        placeholder="Paste a job link to find referrals…"
        className="h-8 min-w-0 flex-1 bg-transparent text-sm placeholder:text-muted-foreground focus-visible:outline-none"
      />
      <Button type="submit" size="sm" variant="outline">
        Run
        <ArrowRight aria-hidden />
      </Button>
    </form>
  );
}
