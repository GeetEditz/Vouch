"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { addKnownContact } from "@/app/actions/known-contact";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FIELDS = [
  { name: "fullName", label: "Their name", type: "text", required: true },
  { name: "email", label: "Their work email", type: "email", required: true },
  { name: "title", label: "Their role (optional)", type: "text", required: false },
] as const;

/** Drafts a referral request to someone the user already knows at the company. */
export function KnownContactButton({ jobId, company }: { jobId: string; company: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (form: FormData) =>
    startTransition(async () => {
      setError(null);
      const result = await addKnownContact({
        jobId,
        fullName: String(form.get("fullName") ?? ""),
        email: String(form.get("email") ?? ""),
        title: String(form.get("title") ?? ""),
      });
      if (!result.ok) setError(result.error);
      else {
        setOpen(false);
        toast.success("Draft ready in Activity. Nothing is sent until you approve it.");
      }
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          I know someone
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ask someone you know at {company}</DialogTitle>
          <DialogDescription>
            We check the address, then write a draft you can edit before approving. A job you haven’t run uses one of today’s runs, and the
            agent won’t search for others on it.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit(new FormData(event.currentTarget));
          }}
          className="space-y-3"
        >
          {FIELDS.map((field) => (
            <div key={field.name} className="space-y-1.5">
              <Label htmlFor={`${field.name}-${jobId}`}>{field.label}</Label>
              <Input id={`${field.name}-${jobId}`} name={field.name} type={field.type} required={field.required} autoComplete="off" />
            </div>
          ))}
          {error ? (
            <p role="alert" className="text-sm text-destructive-text">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Checking…" : "Write the draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
