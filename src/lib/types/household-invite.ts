/** An invite that can still be used. The link itself is never retrievable. */
export interface OpenHouseholdInvite {
  id: number;
  email: string | null;
  /** ISO timestamp. */
  expiresAt: string;
}
