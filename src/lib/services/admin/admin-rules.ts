import type { AccessStatus, HouseholdRole } from "@/lib/access/account-access";

/**
 * A rule the admin ran into, worded for them. Thrown so the surrounding
 * transaction rolls back; `adminAction` turns it into a plain failure result.
 */
export class AdminRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminRuleError";
  }
}

export function isPgError(err: unknown, code: string): boolean {
  return Boolean(err && typeof err === "object" && "code" in err && err.code === code);
}

export interface AccessTransition {
  to: AccessStatus;
  verb: "Approve" | "Reject" | "Suspend" | "Reinstate";
  /** As written in the activity log. */
  past: string;
}

const TRANSITIONS: Record<AccessStatus, readonly AccessTransition[]> = {
  pending: [
    { to: "active", verb: "Approve", past: "Approved" },
    { to: "rejected", verb: "Reject", past: "Rejected" },
  ],
  active: [{ to: "suspended", verb: "Suspend", past: "Suspended" }],
  suspended: [{ to: "active", verb: "Reinstate", past: "Reinstated" }],
  rejected: [{ to: "active", verb: "Approve", past: "Approved" }],
};

export function transitionsFrom(status: AccessStatus): readonly AccessTransition[] {
  return TRANSITIONS[status];
}

export function requireTransition(
  name: string,
  from: AccessStatus,
  to: AccessStatus
): AccessTransition {
  const found = TRANSITIONS[from].find((t) => t.to === to);
  if (found) return found;
  throw new AdminRuleError(
    from === to
      ? `${name} is already ${from}.`
      : `${name} is ${from} now, so that change isn't possible. Reload the page to see the latest.`
  );
}

/** The few facts the safeguards need about a person. */
export interface AccessPerson {
  id: number;
  householdId: number;
  isSuperAdmin: boolean;
  accountStatus: AccessStatus;
  householdRole: HouseholdRole;
}

const isActiveAdmin = (p: AccessPerson) => p.isSuperAdmin && p.accountStatus === "active";

export function assertStillAdmin(people: readonly AccessPerson[], actorUserId: number): void {
  if (!people.some((p) => p.id === actorUserId && isActiveAdmin(p))) {
    throw new AdminRuleError("You no longer have admin access.");
  }
}

export function assertSuperAdminRemains(after: readonly AccessPerson[]): void {
  if (!after.some(isActiveAdmin)) {
    throw new AdminRuleError(
      "This is the last active super-admin. Make someone else a super-admin first."
    );
  }
}

/**
 * A house with active members keeps at least one active owner. A house that
 * already breaks the rule can still have people taken out of it, just not added.
 */
export function assertOwnerRemains(
  before: readonly AccessPerson[],
  after: readonly AccessPerson[],
  householdId: number,
  message: string
): void {
  const activeIn = (people: readonly AccessPerson[]) =>
    people.filter((p) => p.householdId === householdId && p.accountStatus === "active");
  const hasOwner = (people: readonly AccessPerson[]) =>
    activeIn(people).some((p) => p.householdRole === "owner");

  if (activeIn(after).length === 0 || hasOwner(after)) return;
  if (!hasOwner(before) && activeIn(after).length <= activeIn(before).length) return;
  throw new AdminRuleError(message);
}
