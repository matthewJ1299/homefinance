/** How many approvals are waiting, beside the Admin link. */
export function WaitingBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="ml-auto rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold tabular-nums text-destructive-foreground">
      {count}
      <span className="sr-only"> waiting for approval</span>
    </span>
  );
}
