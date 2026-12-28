import { isHouseholdOwner } from "@/lib/access/household-owner";
import { getHouseholdRepository } from "@/lib/repositories";
import { HouseholdInviteService } from "@/lib/services/household-invite.service";
import type { OpenHouseholdInvite } from "@/lib/types/household-invite";
import type { HouseholdMember, HouseholdMemberDetail } from "@/lib/types/household-member";

export interface HouseholdPanelData {
  householdName: string;
  isOwner: boolean;
  /** People who are in the house, suspended ones included. */
  members: HouseholdMemberDetail[];
  /** Signed up through an invite, not approved yet. Empty unless you are an owner. */
  waiting: HouseholdMember[];
  /** Empty unless you are an owner. */
  invites: OpenHouseholdInvite[];
}

/** Settings and onboarding show the same panel, so they load it the same way. */
export async function loadHouseholdPanelData(): Promise<HouseholdPanelData> {
  const isOwner = isHouseholdOwner();
  const repo = getHouseholdRepository();
  const [household, people, invites] = await Promise.all([
    repo.getCurrent(),
    repo.listMembers(),
    isOwner ? new HouseholdInviteService().listOpen() : [],
  ]);
  return {
    householdName: household?.name ?? "Your house",
    isOwner,
    members: people.filter((p) => p.accountStatus === "active" || p.accountStatus === "suspended"),
    waiting: isOwner
      ? people
          .filter((p) => p.accountStatus === "pending")
          .map(({ id, name }) => ({ id, name }))
      : [],
    invites,
  };
}
