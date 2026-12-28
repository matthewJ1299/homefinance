export type SignInOutcome = "code_needed" | "success";
export type SignInFailureReason = "password" | "code";

export interface RecentFailures {
  /** From this address for this email, since they last signed in from it. */
  emailAndIp: number;
  /** For this email from anywhere, since anyone last signed in to it. */
  email: number;
  /** From this address for any email. */
  ip: number;
}

export interface SignInAlert {
  id: number;
  email: string;
  userName: string | null;
  householdId: number | null;
  householdName: string | null;
  ip: string;
  userAgent: string | null;
  reason: SignInFailureReason;
  failures: number;
  createdAt: string;
}

/** Runs before anyone is signed in, so nothing here has a tenant context. */
export interface ISignInAttemptRepository {
  /**
   * Written as a failure before the password is looked at, so parallel guesses
   * count each other. `settle` corrects it if the attempt turns out well.
   */
  begin(email: string, ip: string): Promise<number>;
  settle(attemptId: number, outcome: SignInOutcome): Promise<void>;
  /** For an attempt turned away unread, which must not extend the wait. */
  discard(attemptId: number): Promise<void>;
  countRecentFailures(email: string, ip: string, windowMinutes: number): Promise<RecentFailures>;
  /** Forgives every recent failure for an email. */
  clearFailures(email: string): Promise<void>;
  deleteOlderThan(days: number): Promise<void>;

  /** Null when one was already raised for this email and address in the window. */
  createAlert(input: {
    email: string;
    userId: number | null;
    ip: string;
    userAgent: string | null;
    reason: SignInFailureReason;
    failures: number;
    windowMinutes: number;
  }): Promise<number | null>;
  countAlertsSince(minutes: number): Promise<number>;
  listAlertsForAdmin(limit: number): Promise<SignInAlert[]>;
  countUnseenAlerts(adminUserId: number): Promise<number>;
  markAlertsSeen(adminUserId: number): Promise<void>;
}
