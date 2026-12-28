import { cn } from "@/lib/utils";

export function Panel({
  title,
  description,
  actions,
  flush = false,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** For lists, whose rows carry their own padding and dividers. */
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border bg-card">
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 px-4 py-3",
          flush && "border-b"
        )}
      >
        <div>
          <h2 className="text-sm font-medium">{title}</h2>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className={flush ? undefined : "px-4 pb-4"}>{children}</div>
    </section>
  );
}
