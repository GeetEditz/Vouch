"use client";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { deleteAccount, saveTimezone } from "./actions";

export function AccountCard({
  email,
  timezone,
  timezones,
}: {
  email: string;
  timezone: string;
  timezones: string[];
}) {
  const [zone, setZone] = useState(timezone);
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const matches = confirmation.trim().toLowerCase() === email.toLowerCase();

  return (
    <div className="space-y-6">
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            const result = await saveTimezone(zone);
            if (result.ok) toast.success("Timezone saved");
            else toast.error(result.error);
          });
        }}
      >
        <Label htmlFor="timezone">Timezone</Label>
        <div className="flex gap-2">
          {/* A native select: several hundred options stay fast and searchable by typing. */}
          <select
            id="timezone"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="h-9 min-w-0 flex-1 rounded-lg border border-field bg-input px-3 text-sm text-foreground"
          >
            {timezones.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={pending || zone === timezone}>
            Save
          </Button>
        </div>
      </form>

      <div className="space-y-1">
        <p className="text-sm font-medium">Email</p>
        <p className="text-sm break-all">{email}</p>
      </div>

      <div className="rounded-xl border border-destructive p-4">
        <h3 className="text-sm font-semibold">Delete account</h3>
        <p className="mt-1 mb-3 text-sm">
          Removes your profile, resume, runs and emails. This can’t be undone.
        </p>
        <Dialog onOpenChange={() => setConfirmation("")}>
          <DialogTrigger asChild>
            <Button variant="destructive" size="sm">
              Delete account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete your account?</DialogTitle>
              <DialogDescription>Type {email} to confirm.</DialogDescription>
            </DialogHeader>
            <Input
              aria-label="Your email address"
              type="email"
              autoComplete="off"
              spellCheck={false}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
            <DialogFooter>
              <Button
                variant="destructive"
                disabled={!matches || pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteAccount(confirmation);
                    if (result && !result.ok) toast.error(result.error);
                  })
                }
              >
                {pending ? "Deleting…" : "Delete permanently"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
