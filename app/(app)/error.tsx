"use client";

import { AlertCircle } from "lucide-react";
import { useEffect } from "react";

import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert">
      <EmptyState
        icon={AlertCircle}
        message="This page didn’t load."
        action={<Button onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
