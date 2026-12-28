import { all, get, run, withTransaction } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/db/request-context";
import type {
  ISignInAttemptRepository,
  RecentFailures,
  SignInAlert,
  SignInFailureReason,
  SignInOutcome,
} from "../interfaces/sign-in-attempt.repository";

export class SignInAttemptRepository implements ISignInAttemptRepository {
  async begin(email: string, ip: string): Promise<number> {
    const row = await get<{ id: string | number }>(
      "INSERT INTO sign_in_attempts (email, ip, outcome) VALUES (?, ?, 'failed') RETURNING id",
      [email, ip]
    );
    return Number(row!.id);
  }

  async settle(attemptId: number, outcome: SignInOutcome): Promise<void> {
    await run("UPDATE sign_in_attempts SET outcome = ? WHERE id = ?", [outcome, attemptId]);
  }

  async discard(attemptId: number): Promise<void> {
    await run("DELETE FROM sign_in_attempts WHERE id = ?", [attemptId]);
  }

  async countRecentFailures(
    email: string,
    ip: string,
    windowMinutes: number
  ): Promise<RecentFailures> {
    const row = await get<{ email_and_ip: number; email: number; ip: number }>(
      `WITH recent AS (
         SELECT * FROM sign_in_attempts
          WHERE (email = ? OR ip = ?) AND created_at > NOW() - make_interval(mins => ?::int)
       )
       SELECT COUNT(*) FILTER (
                WHERE email = ? AND ip = ?
                  AND id > COALESCE((SELECT MAX(id) FROM recent WHERE email = ? AND ip = ? AND outcome = 'success'), 0)
              )::int AS email_and_ip,
              COUNT(*) FILTER (
                WHERE email = ?
                  AND id > COALESCE((SELECT MAX(id) FROM recent WHERE email = ? AND outcome = 'success'), 0)
              )::int AS email,
              COUNT(*) FILTER (WHERE ip = ?)::int AS ip
         FROM recent WHERE outcome = 'failed'`,
      [email, ip, windowMinutes, email, ip, email, ip, email, email, ip]
    );
    return { emailAndIp: row?.email_and_ip ?? 0, email: row?.email ?? 0, ip: row?.ip ?? 0 };
  }

  async clearFailures(email: string): Promise<void> {
    await run("UPDATE sign_in_attempts SET outcome = 'cleared' WHERE email = ? AND outcome = 'failed'", [
      email,
    ]);
  }

  async deleteOlderThan(days: number): Promise<void> {
    await run("DELETE FROM sign_in_attempts WHERE created_at < NOW() - make_interval(days => ?::int)", [
      days,
    ]);
  }

  async createAlert(input: {
    email: string;
    userId: number | null;
    ip: string;
    userAgent: string | null;
    reason: SignInFailureReason;
    failures: number;
    windowMinutes: number;
  }): Promise<number | null> {
    return withTransaction(async () => {
      // Two guesses can cross the limit together; only one of them raises it.
      await get("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", [
        `sign-in-alert:${input.email}:${input.ip}`,
      ]);
      const row = await get<{ id: number }>(
        `INSERT INTO sign_in_alerts (email, user_id, ip, user_agent, reason, failures)
         SELECT ?, ?::int, ?, ?, ?, ?::int
          WHERE NOT EXISTS (
            SELECT 1 FROM sign_in_alerts
             WHERE email = ? AND ip = ? AND created_at > NOW() - make_interval(mins => ?::int)
          )
         RETURNING id`,
        [
          input.email,
          input.userId,
          input.ip,
          input.userAgent,
          input.reason,
          input.failures,
          input.email,
          input.ip,
          input.windowMinutes,
        ]
      );
      return row?.id ?? null;
    });
  }

  async countAlertsSince(minutes: number): Promise<number> {
    const row = await get<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM sign_in_alerts WHERE created_at > NOW() - make_interval(mins => ?::int)",
      [minutes]
    );
    return row?.n ?? 0;
  }

  async listAlertsForAdmin(limit: number): Promise<SignInAlert[]> {
    requireSuperAdmin();
    return all<SignInAlert>(
      `SELECT a.id, a.email, u.name AS "userName", h.id AS "householdId", h.name AS "householdName",
              a.ip, a.user_agent AS "userAgent", a.reason, a.failures, a.created_at AS "createdAt"
         FROM sign_in_alerts a
         LEFT JOIN users u ON u.id = a.user_id
         LEFT JOIN households h ON h.id = u.household_id
        ORDER BY a.created_at DESC, a.id DESC LIMIT ?`,
      [limit]
    );
  }

  async countUnseenAlerts(adminUserId: number): Promise<number> {
    requireSuperAdmin();
    const row = await get<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM sign_in_alerts a, users u
        WHERE u.id = ? AND a.created_at > COALESCE(u.sign_in_alerts_last_seen_at, '-infinity')`,
      [adminUserId]
    );
    return row?.n ?? 0;
  }

  async markAlertsSeen(adminUserId: number): Promise<void> {
    requireSuperAdmin();
    await run("UPDATE users SET sign_in_alerts_last_seen_at = NOW() WHERE id = ?", [adminUserId]);
  }
}
