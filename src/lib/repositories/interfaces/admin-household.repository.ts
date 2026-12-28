import type { FeatureKey } from "@/lib/features/registry";
import type { AccessStatus } from "@/lib/access/account-access";

export interface AdminHouseholdSummary {
  id: number;
  name: string;
  approvalStatus: AccessStatus;
  memberCount: number;
  aiTier: "free" | "paid";
  enabledFeatureKeys: FeatureKey[];
  createdAt: string;
}

export interface AdminHouseholdDetail extends AdminHouseholdSummary {}

export interface LockedHousehold {
  id: number;
  name: string;
  approvalStatus: AccessStatus;
}

export interface IAdminHouseholdRepository {
  listHouseholds(): Promise<AdminHouseholdSummary[]>;
  getHousehold(householdId: number): Promise<AdminHouseholdDetail | null>;
  /**
   * Current state, with the row locked until the transaction ends. Conflicts with
   * other admin changes, not with people recording money in the house.
   */
  lockHousehold(householdId: number): Promise<LockedHousehold | null>;
  /** Whether anyone has ever set features here, on or off. */
  hasFeatureRows(householdId: number): Promise<boolean>;
  createHousehold(name: string, approvalStatus?: AccessStatus): Promise<number>;
  setApprovalStatus(householdId: number, status: AccessStatus, note: string | null): Promise<void>;
  renameHousehold(householdId: number, name: string): Promise<void>;
  getAiTier(householdId: number): Promise<"free" | "paid">;
  setAiTier(householdId: number, tier: "free" | "paid"): Promise<void>;
  grantCoreFeatures(householdId: number, grantedByUserId: number): Promise<void>;
}
