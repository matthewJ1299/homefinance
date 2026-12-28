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
  createdAt: string;
}

export interface IAdminUserRepository {
  listUsers(filter?: { householdId?: number; search?: string }): Promise<AdminUserSummary[]>;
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
  setAccountStatus(userId: number, status: AccessStatus): Promise<void>;
  setHouseholdRole(userId: number, role: HouseholdRole): Promise<void>;
  setUserSuperAdmin(userId: number, isSuperAdmin: boolean): Promise<void>;
  moveUserToHousehold(userId: number, householdId: number): Promise<void>;
}
