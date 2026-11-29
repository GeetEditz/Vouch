import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** One tick per run the plan allows today. */
export function RunsMeter({ used, limit }: { used: number; limit: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="flex shrink-0 items-center gap-2 rounded-sm py-1 text-sm">
          <span className="hidden gap-0.5 sm:flex" aria-hidden>
            {Array.from({ length: limit }, (_, index) => (
              <span
                key={index}
                className={cn("h-3.5 w-[3px]", index < used ? "bg-primary" : "bg-border")}
              />
            ))}
          </span>
          <span className="num whitespace-nowrap">
            {used}/{limit}
          </span>
          <span className="hidden text-muted-foreground md:inline">runs today</span>
          <span className="sr-only md:hidden">daily referral runs used</span>
        </button>
      </TooltipTrigger>
      <TooltipContent>Resets at midnight in your timezone</TooltipContent>
    </Tooltip>
  );
}
