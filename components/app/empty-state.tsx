import type { LucideIcon } from "lucide-react";

/** Icon, one line, one action. */
export function EmptyState({
  icon: Icon,
  message,
  action,
}: {
  icon: LucideIcon;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border bg-card px-6 py-16 text-center">
      <Icon className="size-6" aria-hidden />
      <p className="max-w-sm text-sm text-pretty">{message}</p>
      {action}
    </div>
  );
}
