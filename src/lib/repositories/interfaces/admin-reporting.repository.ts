import type { AccessStatus } from "@/lib/access/account-access";

export interface AdminOverviewCounts {
  households: number;
  users: number;
  accounts: number;
  expenses: number;
  income: number;
  transfers: number;
}

export interface ApprovalHouse {
  id: number;
  name: string;
  ownerName: string | null;
  ownerEmail: string | null;
  registeredAt: string;
  /** Null when the rejection predates the audit log. */
  rejectedAt: string | null;
  /** What the admin told them, if anything. */
  note: string | null;
}

export interface ApprovalPerson {
  id: number;
  name: string;
  email: string;
  householdId: number;
  householdName: string;
  householdStatus: AccessStatus;
  /** Null when they did not come in through an invite. */
  invitedByName: string | null;
  registeredAt: string;
  rejectedAt: string | null;
  /** What the admin told them, if anything. */
  note: string | null;
}

export type ApprovalQueueStatus = "pending" | "rejected";

export interface IAdminReportingRepository {
  getOverviewCounts(): Promise<AdminOverviewCounts>;
  /** Houses and people waiting, together. */
  countPendingApprovals(): Promise<number>;
  /** Pending: longest wait first. Rejected: most recent first, capped. */
  listHousesForApproval(status: ApprovalQueueStatus): Promise<ApprovalHouse[]>;
  listPeopleForApproval(status: ApprovalQueueStatus): Promise<ApprovalPerson[]>;
}
