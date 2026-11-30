"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Mail, MailCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { sendMagicLink, signInAsDemo, signInWithGoogle } from "./actions";

const schema = z.object({ email: z.email("Enter a valid email address") });

export function LoginForm({ next, showDemo }: { next?: string; showDemo: boolean }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });
  const emailError = form.formState.errors.email?.message;

  const submit = form.handleSubmit(({ email }) => {
    startTransition(async () => {
      const result = await sendMagicLink({ email, next });
      if (result.ok) {
        setSentTo(email);
        toast.success("Sign-in link sent");
      } else {
        toast.error(result.error);
      }
    });
  });

  const runAction = (action: () => Promise<{ ok: boolean; error?: string } | undefined>) => {
    startTransition(async () => {
      const result = await action();
      if (result && !result.ok) toast.error(result.error);
    });
  };

  if (sentTo) {
    return (
      <div role="status" className="space-y-3">
        <MailCheck className="size-6" aria-hidden />
        <p className="font-semibold">Check your inbox</p>
        <p className="text-sm break-words">
          We sent a sign-in link to <span className="font-medium">{sentTo}</span>.
        </p>
        <Button variant="outline" size="sm" onClick={() => setSentTo(null)}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button
        className="w-full"
        disabled={pending}
        onClick={() => runAction(() => signInWithGoogle(next))}
      >
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={submit} noValidate className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            placeholder="you@example.com…"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "email-error" : undefined}
            {...form.register("email")}
          />
          {emailError ? (
            <p id="email-error" className="text-sm text-destructive-text">
              {emailError}
            </p>
          ) : null}
        </div>
        <Button type="submit" variant="outline" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
          Email me a sign-in link
        </Button>
      </form>

      {showDemo ? (
        <div className="border-t pt-3">
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            disabled={pending}
            onClick={() => runAction(() => signInAsDemo("trial"))}
          >
            Sign in as the demo user (local only)
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            disabled={pending}
            onClick={() => runAction(() => signInAsDemo("paid"))}
          >
            Sign in as the paid demo user (local only)
          </Button>
        </div>
      ) : null}
    </div>
  );
}
