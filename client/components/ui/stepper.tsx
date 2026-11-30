import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

type StepperProps = Omit<React.ComponentProps<"ol">, "children"> & {
  steps: readonly string[];
  /** Index of the current step; earlier steps show as done */
  current: number;
};

/** Numbered steps in a row: done steps get a tick, the current one the brand colour (Atlassian's progress tracker). */
function Stepper({ steps, current, className, ...props }: StepperProps) {
  return (
    <ol data-slot="stepper" className={cn("flex items-center gap-1 overflow-x-auto", className)} {...props}>
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className="flex shrink-0 items-center gap-1">
            {i > 0 && <span aria-hidden className={cn("h-px w-4", done || active ? "bg-brand" : "bg-border")} />}
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full text-[11px] font-semibold",
                done ? "bg-brand text-inverse" : active ? "bg-selected text-selected-text ring-2 ring-brand" : "bg-neutral text-subtle",
              )}
            >
              {done ? <Check className="size-3" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-xs whitespace-nowrap", active ? "font-semibold text-foreground" : "text-subtle")}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export { Stepper };
