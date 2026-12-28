import Link from "next/link";
import { AccessActions } from "@/components/admin/access-actions";
import { ManageUser, type HouseOption } from "@/components/admin/manage-user";
import { Pill, StatusBadge } from "@/components/admin/status-badge";
import { AvatarCircle } from "@/components/ui/avatar-circle";
import type { AccessStatus } from "@/lib/access/account-access";
import type { AdminUserSummary } from "@/lib/repositories/interfaces/admin-user.repository";

export function UserRow({
  user,
  houses,
  house,
  isSelf,
}: {
  user: AdminUserSummary;
  houses: HouseOption[];
  /** Leave out on a house's own page. */
  house?: { name: string; status: AccessStatus };
  isSelf: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4">
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
        <AvatarCircle name={user.name} />
        <div className="min-w-0 space-y-1 text-sm">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{user.name}</span>
            {isSelf ? <span className="text-xs text-muted-foreground">You</span> : null}
            <StatusBadge status={user.accountStatus} />
            <Pill>{user.householdRole === "owner" ? "Owner" : "Member"}</Pill>
            {user.isSuperAdmin ? (
              <Pill className="border-primary/30 text-primary">Super-admin</Pill>
            ) : null}
          </p>
          <p className="break-words text-muted-foreground">{user.email}</p>
          {house ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link
                href={`/admin/houses/${user.householdId}`}
                className="text-primary hover:underline"
              >
                {house.name}
              </Link>
              {/* An active person in a shut house still can't get in. */}
              {house.status !== "active" ? (
                <span className="text-xs text-muted-foreground">House {house.status}</span>
              ) : null}
            </p>
          ) : null}
          {user.mustChangePassword ? (
            <p className="text-xs text-muted-foreground">
              Has a temporary password and hasn&apos;t chosen their own yet
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {/* Suspending an active person lives in Manage, away from a stray tap. */}
        {user.accountStatus !== "active" ? (
          <AccessActions
            target={{ kind: "person", id: user.id, name: user.name }}
            status={user.accountStatus}
          />
        ) : null}
        <ManageUser user={user} houses={houses} isSelf={isSelf} />
      </div>
    </li>
  );
}
