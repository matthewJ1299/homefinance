"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarCircle } from "@/components/ui/avatar-circle";
import { HouseholdInvites } from "@/components/household/household-invites";
import type { HouseholdPanelData } from "@/components/household/load-household-panel-data";
import { renameHousehold } from "@/lib/actions/household.actions";
import type { HouseholdMemberDetail } from "@/lib/types/household-member";

/**
 * The house name, who is in it, and for owners how to add someone.
 *
 * Shared by Settings and the onboarding step so both show the same thing.
 */
export function HouseholdMembersPanel({
  householdName,
  isOwner,
  members,
  waiting,
  invites,
  meUserId,
}: HouseholdPanelData & { meUserId: number }) {
  return (
    <div className="space-y-5">
      <HouseName name={householdName} canEdit={isOwner} />

      <section className="space-y-2" aria-labelledby="household-members-heading">
        <h3 id="household-members-heading" className="text-sm font-medium">
          Who&rsquo;s in it
        </h3>
        <Card className="rounded-2xl px-3.5 py-1.5">
          <ul>
            {members.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-3 border-b border-border/50 py-2.5 last:border-0"
              >
                <AvatarCircle name={m.name} size={32} />
                <span className="min-w-0 flex-1 truncate text-sm">{m.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {standing(m, meUserId)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        {isOwner ? null : (
          <p className="text-sm text-muted-foreground">{whoCanInvite(members)}</p>
        )}
      </section>

      {isOwner ? <HouseholdInvites invites={invites} waiting={waiting} /> : null}
    </div>
  );
}

function standing(member: HouseholdMemberDetail, meUserId: number): string {
  const labels = [];
  if (member.id === meUserId) labels.push("You");
  if (member.role === "owner") labels.push("Owner");
  if (member.accountStatus === "suspended") labels.push("Suspended");
  return labels.join(" \u00b7 ");
}

function whoCanInvite(members: HouseholdMemberDetail[]): string {
  const owners = members
    .filter((m) => m.role === "owner" && m.accountStatus === "active")
    .map((m) => m.name);
  if (owners.length === 0) return "Someone missing? An owner of the house can invite them.";
  return `Someone missing? ${new Intl.ListFormat("en", { type: "disjunction" }).format(owners)} can invite them.`;
}

function HouseName({ name: savedName, canEdit }: { name: string; canEdit: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(savedName);
  const [pending, startTransition] = useTransition();

  if (!canEdit) {
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium">House name</p>
        <p className="break-words text-sm text-muted-foreground">{savedName}</p>
      </div>
    );
  }

  function save() {
    const trimmed = name.trim();
    if (trimmed === "" || trimmed === savedName) return;
    startTransition(async () => {
      const res = await renameHousehold(trimmed);
      if (!res.success) {
        setName(savedName);
        toast.error(res.error);
        return;
      }
      toast.success("House renamed.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="household-name">House name</Label>
      <div className="flex gap-2">
        <Input
          id="household-name"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
          onBlur={save}
          placeholder="e.g. Jordaan house"
        />
        <Button onClick={save} disabled={pending || name.trim() === savedName}>
          Save
        </Button>
      </div>
    </div>
  );
}
