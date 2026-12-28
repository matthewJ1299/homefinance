"use client";

import { useOptimistic } from "react";
import { AccessActions, type AccessTarget } from "@/components/admin/access-actions";
import type { AccessStatus } from "@/lib/access/account-access";

/** Leaves the list as soon as it is decided, and comes back if the server refuses. */
export function ApprovalRow({
  target,
  status,
  children,
}: {
  target: AccessTarget;
  status: AccessStatus;
  children: React.ReactNode;
}) {
  const [decided, setDecided] = useOptimistic(false);
  return (
    // Hidden rather than unmounted: the row owns the request that may bring it back.
    <li
      hidden={decided}
      className={
        decided ? undefined : "flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4"
      }
    >
      <div className="min-w-0 flex-1 basis-56 text-sm">{children}</div>
      <AccessActions target={target} status={status} onOptimistic={() => setDecided(true)} />
    </li>
  );
}
