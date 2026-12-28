import { currentUserId, requireHouseholdId } from "@/lib/db/request-context";

/**
 * Lists the reader may see: the house's shared ones and their own personal ones.
 * Every query that reaches a list or its items goes through this, so knowing an
 * item's id is never enough to read or change it.
 */
export function visibleLists(alias: string): { sql: string; params: number[] } {
  return {
    sql: `${alias}.household_id = ? AND (${alias}.visibility = 'shared' OR ${alias}.owner_user_id = ?)`,
    params: [requireHouseholdId(), currentUserId() ?? -1],
  };
}
