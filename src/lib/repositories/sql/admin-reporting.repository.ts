import { all, get } from "@/lib/db";
import { toAccessStatus } from "@/lib/access/account-access";
import type {
  AdminOverviewCounts,
  ApprovalHouse,
  ApprovalPerson,
  ApprovalQueueStatus,
  IAdminReportingRepository,
} from "../interfaces/admin-reporting.repository";

interface CountsRow {
  households: number;
  users: number;
  accounts: number;
  expenses: number;
  income: number;
  transfers: number;
}

const REJECTED_SHOWN = 20;

function queueOrder(status: ApprovalQueueStatus): string {
  return status === "pending"
    ? 'ORDER BY "registeredAt", id'
    : `ORDER BY "rejectedAt" DESC NULLS LAST, id DESC LIMIT ${REJECTED_SHOWN}`;
}

export class AdminReportingRepository implements IAdminReportingRepository {
  async getOverviewCounts(): Promise<AdminOverviewCounts> {
    const row = await get<CountsRow>(
      `
      SELECT
        (SELECT COUNT(*)::INTEGER FROM households) AS households,
        (SELECT COUNT(*)::INTEGER FROM users) AS users,
        (SELECT COUNT(*)::INTEGER FROM accounts) AS accounts,
        (SELECT COUNT(*)::INTEGER FROM expenses) AS expenses,
        (SELECT COUNT(*)::INTEGER FROM income) AS income,
        (SELECT COUNT(*)::INTEGER FROM transfers) AS transfers
      `
    );
    if (!row) {
      return { households: 0, users: 0, accounts: 0, expenses: 0, income: 0, transfers: 0 };
    }
    return row;
  }
  async countPendingApprovals(): Promise<number> {
    const row = await get<{ count: number }>(
      `SELECT ((SELECT COUNT(*) FROM households WHERE approval_status = 'pending')
             + (SELECT COUNT(*) FROM users WHERE account_status = 'pending'))::int AS count`
    );
    return Number(row?.count ?? 0);
  }

  async listHousesForApproval(status: ApprovalQueueStatus): Promise<ApprovalHouse[]> {
    return all<ApprovalHouse>(
      `SELECT h.id, h.name, o.name AS "ownerName", o.email AS "ownerEmail",
              h.created_at AS "registeredAt", h.access_note AS "note",
              (SELECT MAX(l.created_at) FROM admin_audit_log l
                WHERE l.household_id = h.id AND l.action = 'household.status') AS "rejectedAt"
         FROM households h
         LEFT JOIN LATERAL (
           SELECT u.name, u.email FROM users u
            WHERE u.household_id = h.id
            ORDER BY (u.household_role = 'owner') DESC, u.id LIMIT 1
         ) o ON TRUE
        WHERE h.approval_status = ?
        ${queueOrder(status)}`,
      [status]
    );
  }

  async listPeopleForApproval(status: ApprovalQueueStatus): Promise<ApprovalPerson[]> {
    const rows = await all<Omit<ApprovalPerson, "householdStatus"> & { householdStatus: string }>(
      `SELECT u.id, u.name, u.email, u.household_id AS "householdId",
              h.name AS "householdName", h.approval_status AS "householdStatus",
              (SELECT c.name FROM household_invites i
                 JOIN users c ON c.id = i.created_by_user_id
                WHERE i.accepted_by_user_id = u.id
                ORDER BY i.accepted_at DESC LIMIT 1) AS "invitedByName",
              u.created_at AS "registeredAt", u.access_note AS "note",
              (SELECT MAX(l.created_at) FROM admin_audit_log l
                WHERE l.target_user_id = u.id AND l.action = 'user.status') AS "rejectedAt"
         FROM users u
         JOIN households h ON h.id = u.household_id
        WHERE u.account_status = ?
        ${queueOrder(status)}`,
      [status]
    );
    return rows.map((r) => ({ ...r, householdStatus: toAccessStatus(r.householdStatus) }));
  }
}
