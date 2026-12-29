import { all, get, run } from "@/lib/db";
import {
  toAccessStatus,
  toHouseholdRole,
  type AccessStatus,
  type HouseholdRole,
} from "@/lib/access/account-access";
import type { AdminUserSummary, IAdminUserRepository } from "../interfaces/admin-user.repository";

interface UserRow {
  id: number;
  name: string;
  email: string;
  household_id: number;
  is_super_admin: boolean;
  account_status: string;
  household_role: string;
  must_change_password: boolean | null;
  two_factor_enabled: boolean;
  created_at: string;
}

const COLUMNS = `id, name, email, household_id, is_super_admin, account_status, household_role,
  must_change_password, created_at,
  EXISTS (SELECT 1 FROM user_two_factor t
           WHERE t.user_id = users.id AND t.enabled_at IS NOT NULL) AS two_factor_enabled`;

function toSummary(r: UserRow): AdminUserSummary {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    householdId: r.household_id,
    isSuperAdmin: r.is_super_admin === true,
    accountStatus: toAccessStatus(r.account_status),
    householdRole: toHouseholdRole(r.household_role),
    mustChangePassword: r.must_change_password === true,
    twoFactorEnabled: r.two_factor_enabled === true,
    createdAt: r.created_at,
  };
}

export class AdminUserRepository implements IAdminUserRepository {
  async listUsers(filter?: {
    householdId?: number;
    search?: string;
    status?: AccessStatus;
  }): Promise<AdminUserSummary[]> {
    const clauses: string[] = [];
    const params: (string | number | boolean | null)[] = [];
    if (filter?.householdId != null) {
      clauses.push("household_id = ?");
      params.push(filter.householdId);
    }
    if (filter?.status) {
      clauses.push("account_status = ?");
      params.push(filter.status);
    }
    if (filter?.search?.trim()) {
      // STRPOS, not LIKE: an underscore in an email address is not a wildcard.
      clauses.push("(STRPOS(LOWER(name), ?) > 0 OR STRPOS(LOWER(email), ?) > 0)");
      const q = filter.search.trim().toLowerCase();
      params.push(q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = await all<UserRow>(
      `SELECT ${COLUMNS} FROM users ${where} ORDER BY id`,
      params
    );
    return rows.map(toSummary);
  }

  async getUser(userId: number): Promise<AdminUserSummary | null> {
    const row = await get<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = ?`, [userId]);
    return row ? toSummary(row) : null;
  }

  async lockPeople(householdIds: number[]): Promise<AdminUserSummary[]> {
    const rows = await all<UserRow>(
      `SELECT ${COLUMNS} FROM users
        WHERE household_id IN (${householdIds.map(() => "?").join(", ")}) OR is_super_admin
        ORDER BY id FOR NO KEY UPDATE`,
      householdIds
    );
    return rows.map(toSummary);
  }

  async createUser(input: {
    householdId: number;
    name: string;
    email: string;
    passwordHash: string;
    mustChangePassword?: boolean;
    accountStatus?: AccessStatus;
    householdRole?: HouseholdRole;
  }): Promise<number> {
    const row = await get<{ id: number }>(
      `INSERT INTO users (name, email, password_hash, household_id, must_change_password, account_status, household_role)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        input.name,
        input.email.trim().toLowerCase(),
        input.passwordHash,
        input.householdId,
        input.mustChangePassword === true,
        input.accountStatus ?? "active",
        input.householdRole ?? "member",
      ]
    );
    if (row?.id == null) throw new Error("User insert did not return an id");
    return Number(row.id);
  }

  async setAccountStatus(userId: number, status: AccessStatus, note: string | null): Promise<void> {
    await run("UPDATE users SET account_status = ?, access_note = ? WHERE id = ?", [status, note, userId]);
  }

  async setHouseholdRole(userId: number, role: HouseholdRole): Promise<void> {
    await run("UPDATE users SET household_role = ? WHERE id = ?", [role, userId]);
  }

  async setUserSuperAdmin(userId: number, isSuperAdmin: boolean): Promise<void> {
    await run("UPDATE users SET is_super_admin = ? WHERE id = ?", [isSuperAdmin, userId]);
  }

  async hasLooseRecords(userId: number): Promise<boolean> {
    const row = await get<{ found: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM split_allocations WHERE user_id = ?)
           OR EXISTS (SELECT 1 FROM ai_analysis_run_messages WHERE user_id = ?)
           OR EXISTS (SELECT 1 FROM ai_analysis_run_applications WHERE user_id = ?)
           OR EXISTS (SELECT 1 FROM recon_rules WHERE ? = ANY (participant_user_ids)) AS found`,
      [userId, userId, userId, userId]
    );
    return row?.found === true;
  }

  async moveUserToHousehold(userId: number, householdId: number): Promise<void> {
    await run(
      `UPDATE household_invites
          SET revoked_at = CASE WHEN accepted_at IS NULL THEN COALESCE(revoked_at, NOW())
                                ELSE revoked_at END,
              created_by_user_id = NULL
        WHERE created_by_user_id = ?`,
      [userId]
    );
    await run(
      "UPDATE household_invites SET accepted_by_user_id = NULL WHERE accepted_by_user_id = ?",
      [userId]
    );
    await run("UPDATE users SET household_id = ?, home_list_id = NULL WHERE id = ?", [householdId, userId]);
  }
}
