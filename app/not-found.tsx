import { buttonVariants } from "@/components/ui/button";

/*
 * Part of every route's tree, including the landing page, so it imports no icon
 * or link component (see components/marketing/arrow-right.tsx).
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <div className="flex flex-col items-center gap-4 rounded-xl border bg-card px-6 py-16 text-center">
        <p className="text-sm">There’s no page here.</p>
        <a href="/dashboard" className={buttonVariants()}>
          Go to Today
        </a>
      </div>
    </main>
  );
}
