import type { AccessStatus } from "@/lib/access/account-access";
import { cn } from "@/lib/utils";

const STYLES: Record<AccessStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-warning-surface text-warning border-warning/30" },
  active: { label: "Active", className: "bg-success-surface text-success border-success/30" },
  rejected: {
    label: "Rejected",
    className: "bg-destructive-surface text-destructive border-destructive/30",
  },
  suspended: { label: "Suspended", className: "bg-muted text-muted-foreground" },
};

export function StatusBadge({ status }: { status: AccessStatus }) {
  const { label, className } = STYLES[status];
  return <Pill className={className}>{label}</Pill>;
}

export function Pill({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        className
      )}
    >
      {children}
    </span>
  );
}
