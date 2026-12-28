import type { AccessStatus, HouseholdRole } from "@/lib/access/account-access";

export interface AdminUserSummary {
  id: number;
  name: string;
  email: string;
  householdId: number;
  isSuperAdmin: boolean;
  accountStatus: AccessStatus;
  householdRole: HouseholdRole;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface IAdminUserRepository {
  listUsers(filter?: {
    householdId?: number;
    search?: string;
    status?: AccessStatus;
  }): Promise<AdminUserSummary[]>;
  getUser(userId: number): Promise<AdminUserSummary | null>;
  /**
   * Everyone in these houses plus every super-admin, locked until the transaction
   * ends. That is the full set the last-owner and last-super-admin rules look at.
   * Lock the households first, always in id order.
   */
  lockPeople(householdIds: number[]): Promise<AdminUserSummary[]>;
  createUser(input: {
    householdId: number;
    name: string;
    email: string;
    passwordHash: string;
    mustChangePassword?: boolean;
    /** Defaults to active. */
    accountStatus?: AccessStatus;
    /** Defaults to member. */
    householdRole?: HouseholdRole;
  }): Promise<number>;
  setAccountStatus(userId: number, status: AccessStatus, note: string | null): Promise<void>;
  setHouseholdRole(userId: number, role: HouseholdRole): Promise<void>;
  setUserSuperAdmin(userId: number, isSuperAdmin: boolean): Promise<void>;
  /**
   * Records that name this person without a tenant foreign key, so the schema
   * would let them be stranded in the old house by a move.
   */
  hasLooseRecords(userId: number): Promise<boolean>;
  /**
   * The composite tenant keys refuse this (SQLSTATE 23503) for anyone with data.
   * Invite links are not their data: ones they made that are still open are
   * revoked, and used ones stop naming them.
   */
  moveUserToHousehold(userId: number, householdId: number): Promise<void>;
}
