import { get, run } from "@/lib/db";
import type { ITwoFactorRepository, TwoFactorRecord } from "../interfaces/two-factor.repository";

export class TwoFactorRepository implements ITwoFactorRepository {
  async find(userId: number): Promise<TwoFactorRecord | null> {
    const row = await get<{ secret_encrypted: string; enabled: boolean }>(
      "SELECT secret_encrypted, enabled_at IS NOT NULL AS enabled FROM user_two_factor WHERE user_id = ?",
      [userId]
    );
    return row ? { secretEncrypted: row.secret_encrypted, enabled: row.enabled } : null;
  }

  async savePending(userId: number, secretEncrypted: string): Promise<boolean> {
    const row = await get<{ user_id: number }>(
      `INSERT INTO user_two_factor (user_id, secret_encrypted) VALUES (?, ?)
       ON CONFLICT (user_id) DO UPDATE SET secret_encrypted = EXCLUDED.secret_encrypted, last_used_step = 0
         WHERE user_two_factor.enabled_at IS NULL
       RETURNING user_id`,
      [userId, secretEncrypted]
    );
    return row != null;
  }

  async enable(userId: number, step: number): Promise<boolean> {
    const row = await get<{ user_id: number }>(
      `UPDATE user_two_factor SET enabled_at = NOW(), last_used_step = ?
        WHERE user_id = ? AND enabled_at IS NULL RETURNING user_id`,
      [step, userId]
    );
    return row != null;
  }

  async useStep(userId: number, step: number): Promise<boolean> {
    const row = await get<{ user_id: number }>(
      `UPDATE user_two_factor SET last_used_step = ?
        WHERE user_id = ? AND enabled_at IS NOT NULL AND last_used_step < ? RETURNING user_id`,
      [step, userId, step]
    );
    return row != null;
  }

  async remove(userId: number): Promise<boolean> {
    await run("DELETE FROM user_recovery_codes WHERE user_id = ?", [userId]);
    const row = await get<{ user_id: number }>(
      "DELETE FROM user_two_factor WHERE user_id = ? RETURNING user_id",
      [userId]
    );
    return row != null;
  }

  async replaceRecoveryCodes(userId: number, codeHashes: string[]): Promise<void> {
    await run("DELETE FROM user_recovery_codes WHERE user_id = ?", [userId]);
    for (const hash of codeHashes) {
      await run("INSERT INTO user_recovery_codes (user_id, code_hash) VALUES (?, ?)", [userId, hash]);
    }
  }

  async useRecoveryCode(userId: number, codeHash: string): Promise<boolean> {
    const row = await get<{ id: number }>(
      `UPDATE user_recovery_codes SET used_at = NOW()
        WHERE user_id = ? AND code_hash = ? AND used_at IS NULL RETURNING id`,
      [userId, codeHash]
    );
    return row != null;
  }

  async countUnusedRecoveryCodes(userId: number): Promise<number> {
    const row = await get<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM user_recovery_codes WHERE user_id = ? AND used_at IS NULL",
      [userId]
    );
    return row?.n ?? 0;
  }
}
