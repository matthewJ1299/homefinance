import { all, get } from "@/lib/db";
import { requireHouseholdId } from "@/lib/db/request-context";
import type {
  HouseholdInvite,
  IHouseholdInviteRepository,
  OpenInvite,
} from "../interfaces/household-invite.repository";

const OPEN = "i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > NOW()";

export class HouseholdInviteRepository implements IHouseholdInviteRepository {
  async create(input: {
    tokenHash: string;
    email: string | null;
    createdByUserId: number;
    expiresAt: Date;
  }): Promise<number> {
    const hid = requireHouseholdId();
    const row = await get<{ id: number }>(
      `INSERT INTO household_invites (household_id, token_hash, email, created_by_user_id, expires_at)
       VALUES (?, ?, ?, ?, ?) RETURNING id`,
      [hid, input.tokenHash, input.email, input.createdByUserId, input.expiresAt.toISOString()]
    );
    if (row?.id == null) throw new Error("Invite insert did not return an id");
    return Number(row.id);
  }

  async listForCurrentHousehold(): Promise<HouseholdInvite[]> {
    const hid = requireHouseholdId();
    return all<HouseholdInvite>(
      `SELECT i.id, i.household_id AS "householdId", i.email,
              c.name AS "createdByName", a.name AS "acceptedByName",
              i.created_at AS "createdAt", i.expires_at AS "expiresAt",
              i.accepted_at AS "acceptedAt", i.revoked_at AS "revokedAt"
         FROM household_invites i
         LEFT JOIN users c ON c.id = i.created_by_user_id
         LEFT JOIN users a ON a.id = i.accepted_by_user_id
        WHERE i.household_id = ?
        ORDER BY i.created_at DESC, i.id DESC`,
      [hid]
    );
  }

  async revoke(inviteId: number): Promise<boolean> {
    const hid = requireHouseholdId();
    const row = await get<{ id: number }>(
      `UPDATE household_invites i SET revoked_at = NOW()
        WHERE i.id = ? AND i.household_id = ? AND ${OPEN} RETURNING i.id`,
      [inviteId, hid]
    );
    return row != null;
  }

  async findOpenByTokenHash(tokenHash: string): Promise<OpenInvite | null> {
    const row = await get<OpenInvite>(
      `SELECT i.id, i.household_id AS "householdId", h.name AS "householdName", i.email
         FROM household_invites i
         JOIN households h ON h.id = i.household_id
        WHERE i.token_hash = ? AND h.approval_status = 'active' AND ${OPEN}`,
      [tokenHash]
    );
    return row ?? null;
  }

  async markAccepted(inviteId: number, acceptedByUserId: number): Promise<boolean> {
    const row = await get<{ id: number }>(
      `UPDATE household_invites i SET accepted_at = NOW(), accepted_by_user_id = ?
        WHERE i.id = ? AND ${OPEN} RETURNING i.id`,
      [acceptedByUserId, inviteId]
    );
    return row != null;
  }
}
