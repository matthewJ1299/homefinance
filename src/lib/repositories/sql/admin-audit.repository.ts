import { all, run } from "@/lib/db";
import type {
  AdminAuditAction,
  AdminAuditEntry,
  IAdminAuditRepository,
} from "../interfaces/admin-audit.repository";

export class AdminAuditRepository implements IAdminAuditRepository {
  async record(input: {
    actorUserId: number | null;
    action: AdminAuditAction;
    householdId?: number | null;
    targetUserId?: number | null;
    detail?: string | null;
  }): Promise<void> {
    await run(
      `INSERT INTO admin_audit_log (actor_user_id, action, household_id, target_user_id, detail)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.actorUserId,
        input.action,
        input.householdId ?? null,
        input.targetUserId ?? null,
        input.detail ?? null,
      ]
    );
  }

  async listRecent(
    options: { householdId?: number; limit?: number } = {}
  ): Promise<AdminAuditEntry[]> {
    const where = options.householdId != null ? "WHERE l.household_id = ?" : "";
    const params = options.householdId != null ? [options.householdId] : [];
    return all<AdminAuditEntry>(
      `SELECT l.id, l.action, a.name AS "actorName",
              l.household_id AS "householdId", h.name AS "householdName",
              l.target_user_id AS "targetUserId", t.name AS "targetUserName",
              l.detail, l.created_at AS "createdAt"
         FROM admin_audit_log l
         LEFT JOIN users a ON a.id = l.actor_user_id
         LEFT JOIN households h ON h.id = l.household_id
         LEFT JOIN users t ON t.id = l.target_user_id
         ${where}
        ORDER BY l.created_at DESC, l.id DESC
        LIMIT ?`,
      [...params, options.limit ?? 50]
    );
  }
}
