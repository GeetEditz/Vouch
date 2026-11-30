"use client";

import { CheckCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { APPROVED_NOTE } from "@/lib/run-status";

import { approveAllDrafts } from "./actions";

export function ApproveAll({ draftEmails }: { draftEmails: number }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const approve = () =>
    startTransition(async () => {
      const result = await approveAllDrafts();
      if (result.ok) {
        toast.success(`${result.data?.approved ?? 0} emails approved. ${APPROVED_NOTE}`);
        setOpen(false);
      } else toast.error(result.error);
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <CheckCheck aria-hidden />
          Approve all
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Approve {draftEmails} {draftEmails === 1 ? "email" : "emails"}?
          </DialogTitle>
          <DialogDescription>
            They’ll be queued to send from your Gmail within your window and daily limit. Sending is switched off for now; they’ll wait until it’s on.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={approve} disabled={pending}>
            {pending ? "Approving…" : "Approve all"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
