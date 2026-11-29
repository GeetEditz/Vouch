import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const SEGMENTS = 4;

export function RunsMeter({ used, limit }: { used: number; limit: number }) {
  // Four segments whatever the plan; each stands for a quarter of the limit.
  const filled = limit > 0 ? Math.min(SEGMENTS, Math.ceil((used / limit) * SEGMENTS)) : 0;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="flex items-center gap-3 rounded-lg py-1 text-sm">
          <span className="hidden text-muted-foreground xl:inline">Daily referral runs</span>
          <span className="hidden gap-1 sm:flex" aria-hidden>
            {Array.from({ length: SEGMENTS }, (_, index) => (
              <span
                key={index}
                className={cn("h-1.5 w-5 rounded-xs", index < filled ? "bg-primary" : "bg-secondary")}
              />
            ))}
          </span>
          <span className="num whitespace-nowrap">
            {used}/{limit}
            <span className="hidden font-sans md:inline"> today</span>
            <span className="sr-only"> daily referral runs used</span>
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent>Resets at midnight in your timezone</TooltipContent>
    </Tooltip>
  );
}
