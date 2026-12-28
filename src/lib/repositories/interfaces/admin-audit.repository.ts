export const ADMIN_AUDIT_ACTIONS = [
  "household.create",
  "household.rename",
  "household.status",
  "household.features",
  "user.create",
  "user.status",
  "user.role",
  "user.move",
  "user.super_admin",
  "user.password_reset",
  "user.two_factor_reset",
] as const;
export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export interface AdminAuditEntry {
  id: number;
  action: string;
  actorName: string | null;
  householdId: number | null;
  householdName: string | null;
  targetUserId: number | null;
  targetUserName: string | null;
  detail: string | null;
  createdAt: string;
}

/** Cross-tenant: callers must be behind `adminAction` or the admin layout. */
export interface IAdminAuditRepository {
  /** Call inside the transaction that makes the change. Never put a password in `detail`. */
  record(input: {
    /** Null for a command run on the server. */
    actorUserId: number | null;
    action: AdminAuditAction;
    householdId?: number | null;
    targetUserId?: number | null;
    detail?: string | null;
  }): Promise<void>;
  listRecent(options?: { householdId?: number; limit?: number }): Promise<AdminAuditEntry[]>;
}
