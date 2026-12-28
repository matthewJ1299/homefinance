import { getRequestContext } from "@/lib/db/request-context";

/** Fails closed: no context, or a context with no role, is not an owner. */
export function isHouseholdOwner(): boolean {
  return getRequestContext()?.householdRole === "owner";
}
