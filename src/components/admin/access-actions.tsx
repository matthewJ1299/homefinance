"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAdminAction } from "@/components/admin/use-admin-action";
import type { AccessStatus } from "@/lib/access/account-access";
import { adminSetHouseholdStatus } from "@/lib/actions/admin/admin-household.actions";
import { adminSetUserStatus } from "@/lib/actions/admin/admin-user.actions";
import { transitionsFrom, type AccessTransition } from "@/lib/services/admin/admin-rules";

export type AccessTarget = { kind: "house" | "person"; id: number; name: string };

const CONSEQUENCE = {
  house: {
    Reject: "Nobody in this house will be able to use the app. You can still approve it later.",
    Suspend:
      "Everyone in this house is locked out straight away. Nothing is deleted, and you can reinstate it at any time.",
  },
  person: {
    Reject: "They won't be able to use the app. You can still approve them later.",
    Suspend:
      "They are locked out straight away. Nothing is deleted, and you can reinstate them at any time.",
  },
} as const;

function consequence(target: AccessTarget, verb: AccessTransition["verb"]): string {
  return verb === "Reject" || verb === "Suspend" ? CONSEQUENCE[target.kind][verb] : "";
}

/** The changes possible from where a house or person is now. Shutting someone out asks first. */
export function AccessActions({
  target,
  status,
  onOptimistic,
  onSettled,
}: {
  target: AccessTarget;
  status: AccessStatus;
  onOptimistic?: () => void;
  onSettled?: () => void;
}) {
  const [confirming, setConfirming] = useState<AccessTransition | null>(null);
  const noteId = useId();
  const [note, setNote] = useState("");
  const { isPending, run } = useAdminAction();

  function apply({ to, past }: AccessTransition) {
    run(
      () =>
        target.kind === "house"
          ? adminSetHouseholdStatus({ householdId: target.id, status: to, note })
          : adminSetUserStatus({ userId: target.id, status: to, note }),
      {
        success: `${past} ${target.name}.`,
        optimistic: onOptimistic,
        onSettled: () => {
          setConfirming(null);
          setNote("");
          onSettled?.();
        },
      }
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {transitionsFrom(status).map((transition) => {
          const letsIn = transition.to === "active";
          return (
            <Button
              key={transition.to}
              type="button"
              size="sm"
              variant={letsIn ? "default" : "outline"}
              className={letsIn ? undefined : "text-destructive"}
              disabled={isPending}
              aria-label={`${transition.verb} ${target.name}`}
              onClick={() => (letsIn ? apply(transition) : setConfirming(transition))}
            >
              {transition.verb}
            </Button>
          );
        })}
      </div>
      <ConfirmDialog
        open={confirming != null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={confirming ? `${confirming.verb} ${target.name}?` : ""}
        description={confirming ? consequence(target, confirming.verb) : ""}
        confirmLabel={confirming?.verb}
        destructive
        isPending={isPending}
        onConfirm={() => confirming && apply(confirming)}
      >
        <div className="mt-3 space-y-1">
          <Label htmlFor={noteId}>Reason (optional)</Label>
          <Input
            id={noteId}
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            aria-describedby={`${noteId}-hint`}
          />
          <p id={`${noteId}-hint`} className="text-xs text-muted-foreground">
            {target.kind === "house" ? "Everyone in the house sees" : "They see"} this when they sign in.
          </p>
        </div>
      </ConfirmDialog>
    </>
  );
}
