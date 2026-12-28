export const ACCESS_STATUSES = ["pending", "active", "rejected", "suspended"] as const;

/** Shared by `households.approval_status` and `users.account_status`. */
export type AccessStatus = (typeof ACCESS_STATUSES)[number];

export const HOUSEHOLD_ROLES = ["owner", "member"] as const;
export type HouseholdRole = (typeof HOUSEHOLD_ROLES)[number];

export function isAccessStatus(value: unknown): value is AccessStatus {
  return typeof value === "string" && (ACCESS_STATUSES as readonly string[]).includes(value);
}

/** An unrecognised status is treated as suspended: unknown must never mean allowed. */
export function toAccessStatus(value: unknown): AccessStatus {
  return isAccessStatus(value) ? value : "suspended";
}

export function toHouseholdRole(value: unknown): HouseholdRole {
  return value === "owner" ? "owner" : "member";
}

/**
 * Whether someone may use the app, from their own status and their household's.
 *
 * Super-admins are exempt from the household gate so that suspending their own
 * house cannot lock them out of undoing it. Their own account status still counts.
 */
export function resolveAccess(input: {
  accountStatus: AccessStatus;
  householdStatus: AccessStatus;
  isSuperAdmin: boolean;
}): AccessStatus {
  if (input.accountStatus !== "active") return input.accountStatus;
  if (input.isSuperAdmin) return "active";
  return input.householdStatus;
}
