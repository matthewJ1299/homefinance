import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminAuditEntry } from "@/lib/repositories/interfaces/admin-audit.repository";
import { formatDisplayDateTime } from "@/lib/utils/date";

export function ActivityList({
  entries,
  showHouse = false,
}: {
  entries: AdminAuditEntry[];
  /** Off on a house's own page, where it would repeat on every line. */
  showHouse?: boolean;
}) {
  if (entries.length === 0) {
    return <EmptyState message="Nothing yet. Changes made in this admin area show up here." />;
  }
  return (
    <ul className="divide-y text-sm">
      {entries.map((e) => (
        <li key={e.id} className="px-4 py-3">
          <p>
            {e.targetUserName ? <span className="font-medium">{e.targetUserName}: </span> : null}
            {e.detail ?? e.action}
            {showHouse && e.householdId ? (
              <>
                {" · "}
                <Link
                  href={`/admin/houses/${e.householdId}`}
                  className="text-primary hover:underline"
                >
                  {e.householdName}
                </Link>
              </>
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground">
            {e.actorName ??
              (e.action === "user.two_factor_reset" ? "Server command" : "Someone since removed")} · {formatDisplayDateTime(e.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}
