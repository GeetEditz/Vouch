"use client";

import { OctagonX } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { stopEverything } from "@/app/actions/stop-everything";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { HoldToConfirm } from "@/components/ui/hold-to-confirm";

export function StopEverything() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await stopEverything();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const count = result.data?.cancelled ?? 0;
      toast.success(`Stopped. ${count} scheduled ${count === 1 ? "email" : "emails"} cancelled.`);
      setOpen(false);
    });

  return (
    <section aria-labelledby="stop" className="mt-8 rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 id="stop" className="font-semibold">
            Emergency stop
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pauses Autopilot and cancels every scheduled email and follow-up.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="destructive">
              <OctagonX aria-hidden />
              Stop everything
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Stop everything?</DialogTitle>
              <DialogDescription>
                Cancelled emails can’t be restored. Emails already sent are not affected.
              </DialogDescription>
            </DialogHeader>
            <HoldToConfirm
              label={pending ? "Stopping…" : "Press and hold to stop"}
              onConfirm={confirm}
              disabled={pending}
            />
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
