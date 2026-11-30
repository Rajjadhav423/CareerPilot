import { cn } from "@/lib/utils";

type ProgressBarProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** 0 to max */
  value: number;
  max: number;
  /** What it measures, read out by screen readers */
  label: string;
};

/** A thin rounded bar filled in the brand colour, e.g. progress towards a weekly goal (Atlassian's progress bar). */
function ProgressBar({ value, max, label, className, ...props }: ProgressBarProps) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      data-slot="progress-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-neutral", className)}
      {...props}
    >
      <div className={cn("h-full rounded-full", percent >= 100 ? "bg-success-bold" : "bg-brand")} style={{ width: `${percent}%` }} />
    </div>
  );
}

export { ProgressBar };
