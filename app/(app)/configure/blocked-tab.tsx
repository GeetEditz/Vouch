"use client";

import { Ban, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { blockCompany, unblockCompany } from "./actions";

export type Blocked = { id: string; name: string; domain: string | null };

export function BlockedTab({
  blocked,
  companies,
  suggestion,
}: {
  blocked: Blocked[];
  companies: string[];
  /** The user's current employer, if we know it and it isn't blocked yet. */
  suggestion: string | null;
}) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();

  const block = (value: string) =>
    startTransition(async () => {
      const result = await blockCompany(value);
      if (result.ok) {
        toast.success(`${value} blocked`);
        setText("");
      } else toast.error(result.error);
    });

  return (
    <div className="space-y-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          block(text);
        }}
        className="space-y-2"
      >
        <Label htmlFor="block-company">Company name or domain</Label>
        <div className="flex gap-2">
          <Input
            id="block-company"
            name="company"
            list="known-companies"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Acme or acme.com…"
          />
          <datalist id="known-companies">
            {companies.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <Button type="submit" disabled={pending}>
            Block
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Blocked companies are left out of jobs, runs and outreach.
        </p>
      </form>

      {suggestion ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm">
          <p>
            You work at <span className="font-medium">{suggestion}</span>. Block it?
          </p>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => block(suggestion)}>
            Block {suggestion}
          </Button>
        </div>
      ) : null}

      {blocked.length ? (
        <ul className="divide-y rounded-xl border bg-card">
          {blocked.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
              <span className="min-w-0 break-words">{item.name || item.domain}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Unblock ${item.name || item.domain}`}
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await unblockCompany(item.id);
                    if (result.ok) toast.success("Unblocked");
                    else toast.error(result.error);
                  })
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Ban} message="No companies are blocked." />
      )}
    </div>
  );
}
