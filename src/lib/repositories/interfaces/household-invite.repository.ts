export interface HouseholdInvite {
  id: number;
  householdId: number;
  /** Lower-cased. When set, only this address can use the invite. */
  email: string | null;
  createdByName: string | null;
  acceptedByName: string | null;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
}

/** What someone holding a valid link may be shown before they have an account. */
export interface OpenInvite {
  id: number;
  householdId: number;
  householdName: string;
  email: string | null;
}

export interface IHouseholdInviteRepository {
  /** Tenant-scoped: creates in the current household. */
  create(input: {
    tokenHash: string;
    email: string | null;
    createdByUserId: number;
    expiresAt: Date;
  }): Promise<number>;
  /** Tenant-scoped: every invite for the current household, newest first. */
  listForCurrentHousehold(): Promise<HouseholdInvite[]>;
  /** Tenant-scoped. False when there was no open invite with that id. */
  revoke(inviteId: number): Promise<boolean>;
  /**
   * No tenant context: the holder has no account yet, so the token is the
   * authority. Null when unknown, used, revoked, expired, or the household is
   * not active.
   */
  findOpenByTokenHash(tokenHash: string): Promise<OpenInvite | null>;
  /**
   * Spends the invite. Call in the same transaction as the user insert. False
   * when someone else spent, revoked or outlived it first; roll back.
   */
  markAccepted(inviteId: number, acceptedByUserId: number): Promise<boolean>;
}
