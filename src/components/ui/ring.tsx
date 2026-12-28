import { cn } from "@/lib/utils";

/** How much of something is used, as a ring. The figure beside it carries the meaning. */
export function Ring({ pct, over, className }: { pct: number; over?: boolean; className?: string }) {
  const r = 15;
  const length = 2 * Math.PI * r;
  const used = over ? 1 : Math.max(0, Math.min(1, pct / 100));
  return (
    <svg aria-hidden viewBox="0 0 38 38" fill="none" strokeWidth="7" className={cn("h-9 w-9 shrink-0", className)}>
      <circle cx="19" cy="19" r={r} className="stroke-muted" />
      {used > 0 ? (
        <circle
          cx="19"
          cy="19"
          r={r}
          strokeDasharray={`${used * length} ${length}`}
          transform="rotate(-90 19 19)"
          className={over ? "stroke-destructive" : "stroke-primary"}
        />
      ) : null}
    </svg>
  );
}
