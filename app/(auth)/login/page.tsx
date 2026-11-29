import type { Metadata } from "next";

import { Wordmark } from "@/components/app/wordmark";
import { serverEnv } from "@/lib/env.server";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12">
      <Wordmark className="text-2xl" />
      <div className="w-full max-w-sm rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">New here? This creates your account.</p>
        {error ? (
          <p role="alert" className="mb-4 rounded-lg border border-destructive p-3 text-sm">
            That sign-in link is invalid or has expired. Request a new one.
          </p>
        ) : null}
        <LoginForm next={next} showDemo={serverEnv.demoLoginEnabled} />
      </div>
    </main>
  );
}
