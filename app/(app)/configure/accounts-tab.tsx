"use client";

import { Check, Mail, User } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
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

import { disconnectGmail } from "./actions";

export type GmailAccount = {
  email: string | null;
  scopes: string[];
  status: "active" | "expired" | "revoked";
} | null;

const NOTICES: Record<string, string> = {
  connected: "Gmail is connected.",
  permission: "Gmail wasn’t connected: allow sending email when Google asks.",
  failed: "Gmail wasn’t connected. Try again.",
  unavailable: "Connecting Gmail isn’t set up on this server yet.",
};

const SCOPES: Record<string, string> = {
  openid: "Know which Google account this is",
  email: "See that account’s email address",
  "https://www.googleapis.com/auth/userinfo.email": "See that account’s email address",
  "https://www.googleapis.com/auth/gmail.send": "Send email on your behalf",
  "https://www.googleapis.com/auth/gmail.readonly": "Read mail (no longer used)",
};

export function AccountsTab({ gmail, canConnect, notice }: { gmail: GmailAccount; canConnect: boolean; notice?: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const needsConnect = gmail?.status !== "active";

  const disconnect = () =>
    startTransition(async () => {
      const result = await disconnectGmail();
      if (result.ok) {
        toast.success("Gmail disconnected");
        setOpen(false);
      } else toast.error(result.error);
    });

  return (
    <div className="space-y-4">
      <section className="rounded-xl border bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Mail className="size-5" aria-hidden />
          <h2 className="font-semibold">Gmail</h2>
          {gmail ? (
            gmail.status === "active" ? (
              <Badge>
                <Check aria-hidden />
                Connected
              </Badge>
            ) : (
              <Badge variant="destructive">{gmail.status === "expired" ? "Expired" : "Revoked"}</Badge>
            )
          ) : (
            <Badge variant="outline">Not connected</Badge>
          )}
        </div>

        {gmail ? (
          <>
            <p className="mt-3 text-sm break-all">{gmail.email}</p>
            <ul className="mt-2 text-sm">
              {gmail.scopes.map((scope) => (
                <li key={scope} className="flex flex-wrap gap-x-2">
                  <span>{SCOPES[scope] ?? "Other access"}</span>
                  <span className="num break-all text-muted-foreground">{scope.split("/").pop()}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-3 text-sm">
            Vouch asks only to send email from your account. It never reads your mail.
          </p>
        )}

        {gmail?.scopes.some((scope) => scope.endsWith("gmail.readonly")) ? (
          <p role="note" className="mt-3 rounded-lg border p-3 text-sm">
            You earlier allowed Vouch to read mail. It no longer does. To take that permission back, choose Disconnect, then
            connect again.
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {/* A working connection needs no connect button; only a missing or broken one does. */}
          {needsConnect ? (
            canConnect ? (
              <Button asChild>
                {/* A full navigation: this leaves for Google. */}
                <a href="/api/gmail/connect">{gmail ? "Reconnect" : "Connect Gmail"}</a>
              </Button>
            ) : (
              <Button disabled aria-describedby="gmail-note">
                {gmail ? "Reconnect" : "Connect Gmail"}
              </Button>
            )
          ) : null}
          {gmail ? (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">Disconnect</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Disconnect Gmail?</DialogTitle>
                  <DialogDescription>
                    Vouch’s access is removed, and nothing can be sent until you connect again.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={disconnect} disabled={pending}>
                    {pending ? "Disconnecting…" : "Disconnect"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>
        {notice && NOTICES[notice] ? (
          <p role="status" className="mt-2 text-sm">
            {NOTICES[notice]}
          </p>
        ) : null}
        {needsConnect && !canConnect ? (
          <p id="gmail-note" className="mt-2 text-sm text-muted-foreground">
            Connecting Gmail isn’t set up on this server yet.
          </p>
        ) : null}
      </section>

      <section className="rounded-xl border bg-card p-6">
        <div className="flex items-center gap-3">
          <User className="size-5" aria-hidden />
          <h2 className="font-semibold">LinkedIn</h2>
        </div>
        <p className="mt-3 text-sm">
          Imports your name, headline and photo. LinkedIn messaging isn’t supported; outreach is by
          email.
        </p>
        <Button className="mt-4" variant="outline" disabled aria-describedby="linkedin-note">
          Import profile
        </Button>
        <p id="linkedin-note" className="mt-2 text-sm text-muted-foreground">
          Profile import isn’t built yet.
        </p>
      </section>
    </div>
  );
}
