import QRCode from "qrcode";
import { generateRecoveryCodes, hashRecoveryCode } from "@/lib/access/recovery-codes";
import { generateTotpSecret, matchTotp, otpauthUrl } from "@/lib/access/totp";
import { decryptTotpSecret, encryptTotpSecret } from "@/lib/access/two-factor-crypto";
import { withTransaction } from "@/lib/db";
import { getTwoFactorRepository } from "@/lib/repositories";

export interface TwoFactorSetup {
  /** For typing in by hand when the camera is no use. */
  secret: string;
  qrSvg: string;
}

export class TwoFactorService {
  constructor(private repo = getTwoFactorRepository()) {}

  async isEnabled(userId: number): Promise<boolean> {
    return (await this.repo.find(userId))?.enabled === true;
  }

  async status(userId: number): Promise<{ enabled: boolean; recoveryCodesLeft: number }> {
    const enabled = await this.isEnabled(userId);
    return {
      enabled,
      recoveryCodesLeft: enabled ? await this.repo.countUnusedRecoveryCodes(userId) : 0,
    };
  }

  /** Null when it is already on. Nothing changes at sign-in until `confirm`. */
  async start(userId: number, email: string): Promise<TwoFactorSetup | null> {
    const secret = generateTotpSecret();
    if (!(await this.repo.savePending(userId, encryptTotpSecret(userId, secret)))) return null;
    const qrSvg = await QRCode.toString(otpauthUrl(secret, email), { type: "svg", margin: 2 });
    return { secret, qrSvg };
  }

  /** Switches it on once the app has proved it works. Returns the recovery codes, once. */
  async confirm(userId: number, code: string): Promise<string[] | null> {
    const record = await this.repo.find(userId);
    if (!record || record.enabled) return null;
    const step = matchTotp(decryptTotpSecret(userId, record.secretEncrypted), code.replace(/\s/g, ""));
    if (step == null) return null;
    return withTransaction(async () => {
      if (!(await this.repo.enable(userId, step))) return null;
      return this.issueRecoveryCodes(userId);
    });
  }

  /** Checks and spends an app code or a recovery code. Each works once. */
  async verify(userId: number, input: string): Promise<boolean> {
    const record = await this.repo.find(userId);
    if (!record?.enabled) return false;

    // First, so these still work if the server's encryption key was changed.
    const recovery = hashRecoveryCode(input);
    if (recovery) return this.repo.useRecoveryCode(userId, recovery);

    const step = matchTotp(decryptTotpSecret(userId, record.secretEncrypted), input.replace(/\s/g, ""));
    return step != null && this.repo.useStep(userId, step);
  }

  async renewRecoveryCodes(userId: number): Promise<string[]> {
    return withTransaction(() => this.issueRecoveryCodes(userId));
  }

  async remove(userId: number): Promise<boolean> {
    return withTransaction(() => this.repo.remove(userId));
  }

  private async issueRecoveryCodes(userId: number): Promise<string[]> {
    const codes = generateRecoveryCodes();
    await this.repo.replaceRecoveryCodes(userId, codes.map((c) => hashRecoveryCode(c)!));
    return codes;
  }
}
