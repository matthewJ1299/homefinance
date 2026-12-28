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

export interface IAdminHouseholdRepository {
  listHouseholds(): Promise<AdminHouseholdSummary[]>;
  getHousehold(householdId: number): Promise<AdminHouseholdDetail | null>;
  createHousehold(name: string, approvalStatus?: AccessStatus): Promise<number>;
  setApprovalStatus(householdId: number, status: AccessStatus): Promise<void>;
  renameHousehold(householdId: number, name: string): Promise<void>;
  getAiTier(householdId: number): Promise<"free" | "paid">;
  setAiTier(householdId: number, tier: "free" | "paid"): Promise<void>;
  grantCoreFeatures(householdId: number, grantedByUserId: number): Promise<void>;
}
