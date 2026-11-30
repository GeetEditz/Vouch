"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { addBoard, probeBoard, retireBoard } from "./actions";

function useAction() {
  const [pending, startTransition] = useTransition();
  const run = (action: () => ReturnType<typeof probeBoard>, then?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return void toast.error(result.error);
      toast.success(result.message);
      then?.();
    });
  return { pending, run };
}

export function AddBoard() {
  const [link, setLink] = useState("");
  const [company, setCompany] = useState("");
  const { pending, run } = useAction();

  return (
    <form
      className="mb-6 flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => addBoard(link, company),
          () => {
            setLink("");
            setCompany("");
          },
        );
      }}
    >
      <div className="min-w-60 flex-1 space-y-2">
        <Label htmlFor="board-link">Careers page link</Label>
        <Input id="board-link" type="url" autoComplete="off" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://jobs.lever.co/…" />
      </div>
      <div className="min-w-40 space-y-2">
        <Label htmlFor="board-company">Company</Label>
        <Input id="board-company" autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
      </div>
      <Button type="submit" disabled={pending || !link.trim()}>
        Add board
      </Button>
    </form>
  );
}

export function BoardActions({ id, name, retired }: { id: string; name: string; retired: boolean }) {
  const { pending, run } = useAction();
  return (
    <div className="flex justify-end gap-2">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => probeBoard(id))}>
        Probe<span className="sr-only"> {name}</span>
      </Button>
      <Button size="sm" variant="ghost" disabled={pending || retired} onClick={() => run(() => retireBoard(id))}>
        Retire<span className="sr-only"> {name}</span>
      </Button>
    </div>
  );
}
