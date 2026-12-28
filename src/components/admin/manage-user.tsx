"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField } from "@/components/ui/select-field";
import { Sheet } from "@/components/ui/sheet";
import { AccessActions } from "@/components/admin/access-actions";
import { TempPasswordDialog } from "@/components/admin/temp-password-dialog";
import { useAdminAction } from "@/components/admin/use-admin-action";
import {
  adminMoveUser,
  adminResetTwoFactor,
  adminResetUserPassword,
  adminSetUserRole,
  adminSetUserSuperAdmin,
} from "@/lib/actions/admin/admin-user.actions";
import type { AdminUserSummary } from "@/lib/repositories/interfaces/admin-user.repository";

export interface HouseOption {
  id: number;
  name: string;
}

type ManagedUser = Pick<
  AdminUserSummary,
  "id" | "name" | "email" | "householdId" | "householdRole" | "isSuperAdmin" | "accountStatus" | "twoFactorEnabled"
>;

function Row({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      {children}
    </div>
  );
}

/** Everything an admin can do to one person, behind a single button. */
export function ManageUser({
  user,
  houses,
  isSelf,
}: {
  user: ManagedUser;
  houses: HouseOption[];
  isSelf: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<"password" | "twoFactor" | "admin" | "move" | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [issued, setIssued] = useState<{ name: string; tempPassword: string } | null>(null);
  const { isPending, run } = useAdminAction();

  const destination = houses.find((h) => String(h.id) === moveTo);
  const isOwner = user.householdRole === "owner";
  const close = () => setConfirm(null);
  // The sheet covers the toasts, so it steps aside once there is a result to read.
  const settled = () => {
    setConfirm(null);
    setOpen(false);
  };

  const confirms = {
    password: {
      title: `Reset password for ${user.name}?`,
      description:
        "You get a temporary password to pass on. Their current one stops working, and they choose a new one when they sign in.",
      confirmLabel: "Reset password",
      onConfirm: () =>
        run(() => adminResetUserPassword({ userId: user.id }), {
          success: `Password reset for ${user.name}.`,
          onSuccess: ({ tempPassword }) => setIssued({ name: user.name, tempPassword }),
          onSettled: settled,
        }),
    },
    twoFactor: {
      title: `Reset two-step sign-in for ${user.name}?`,
      description:
        "Their app and recovery codes stop working, and their password alone will sign them in. First make sure it's really them asking.",
      confirmLabel: "Reset",
      onConfirm: () =>
        run(() => adminResetTwoFactor({ userId: user.id }), {
          success: `Two-step sign-in reset for ${user.name}.`,
          onSettled: settled,
        }),
    },
    admin: {
      title: user.isSuperAdmin
        ? `Remove super-admin access from ${user.name}?`
        : `Make ${user.name} a super-admin?`,
      description: user.isSuperAdmin
        ? "They lose this admin area straight away. Their own house is not affected."
        : "They will be able to see and change every house and person in this admin area. They have to set up two-step sign-in first.",
      confirmLabel: user.isSuperAdmin ? "Remove access" : "Make super-admin",
      onConfirm: () =>
        run(
          () => adminSetUserSuperAdmin({ userId: user.id, isSuperAdmin: !user.isSuperAdmin }),
          {
            success: user.isSuperAdmin
              ? `${user.name} is no longer a super-admin.`
              : `${user.name} is now a super-admin.`,
            onSettled: settled,
          }
        ),
    },
    move: {
      title: `Move ${user.name} to ${destination?.name}?`,
      description: "They will see the new house's budget and transactions instead of the old one's.",
      confirmLabel: "Move",
      onConfirm: () =>
        run(() => adminMoveUser({ userId: user.id, householdId: Number(moveTo) }), {
          success: `Moved ${user.name} to ${destination?.name}.`,
          onSuccess: () => setMoveTo(""),
          onSettled: settled,
        }),
    },
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Manage ${user.name}`}
        onClick={() => setOpen(true)}
      >
        Manage
      </Button>
      {/* Mounted only while open: a long user list would otherwise carry one each. */}
      {open ? (
        <Sheet open onOpenChange={setOpen} label={`Manage ${user.name}`}>
          <div className="overflow-y-auto px-4 pb-6">
            <div className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <h2 className="font-semibold">{user.name}</h2>
                <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>

            {isSelf ? (
              <p className="border-t py-3 text-sm text-muted-foreground">
                This is you. Another super-admin has to change your access.
              </p>
            ) : (
              <Row
                title="Access"
                detail={`Currently ${user.accountStatus}. Suspending keeps all their records.`}
              >
                <AccessActions
                  target={{ kind: "person", id: user.id, name: user.name }}
                  status={user.accountStatus}
                onSettled={settled}
                />
              </Row>
            )}

            {!(isSelf && isOwner) ? (
              <Row
                title={isOwner ? "Owner of the house" : "Member of the house"}
                detail="Owners invite people and manage who is in the house."
              >
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() =>
                    run(
                      () => adminSetUserRole({ userId: user.id, role: isOwner ? "member" : "owner" }),
                      {
                      success: `${user.name} is now ${isOwner ? "a member" : "an owner"}.`,
                      onSettled: settled,
                    }
                    )
                  }
                >
                  {isOwner ? "Make member" : "Make owner"}
                </Button>
              </Row>
            ) : null}

            <Row title="Password" detail="For someone who can't sign in.">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirm("password")}
              >
                Reset password
              </Button>
            </Row>

            {!isSelf && user.twoFactorEnabled ? (
              <Row title="Two-step sign-in" detail="On. Reset it if they've lost their phone.">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirm("twoFactor")}
                >
                  Reset two-step
                </Button>
              </Row>
            ) : null}

            {!isSelf ? (
              <Row
                title="Super-admin"
                detail={user.isSuperAdmin ? "Can use this admin area." : "Can't use this admin area."}
              >
                <Button type="button" size="sm" variant="outline" onClick={() => setConfirm("admin")}>
                  {user.isSuperAdmin ? "Remove access" : "Make super-admin"}
                </Button>
              </Row>
            ) : null}

            {houses.length > 1 ? (
              <div className="border-t py-3">
                <p className="text-sm font-medium">Move to another house</p>
                <p className="text-xs text-muted-foreground">
                  Only for someone with nothing recorded yet, such as a person added to the wrong
                  house.
                </p>
                <div className="mt-2 flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <SelectField
                      aria-label="House to move to"
                      value={moveTo}
                      onChange={(e) => setMoveTo(e.target.value)}
                    >
                      <option value="">Choose a house</option>
                      {houses
                        .filter((h) => h.id !== user.householdId)
                        .map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                    </SelectField>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!moveTo}
                    onClick={() => setConfirm("move")}
                  >
                    Move
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </Sheet>
      ) : null}
      {confirm ? (
        <ConfirmDialog
          open
          onOpenChange={(next) => !next && close()}
          {...confirms[confirm]}
          destructive={confirm === "password" || confirm === "twoFactor" || (confirm === "admin" && user.isSuperAdmin)}
          isPending={isPending}
        />
      ) : null}
      <TempPasswordDialog issued={issued} onClose={() => setIssued(null)} />
    </>
  );
}
