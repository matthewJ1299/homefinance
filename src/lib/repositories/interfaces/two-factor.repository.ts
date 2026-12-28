export interface TwoFactorRecord {
  secretEncrypted: string;
  enabled: boolean;
}

/** Keyed by person, not household. Callers must have established who that is. */
export interface ITwoFactorRepository {
  find(userId: number): Promise<TwoFactorRecord | null>;
  /** Starts over with a new secret. False when it is already switched on. */
  savePending(userId: number, secretEncrypted: string): Promise<boolean>;
  /** False when there is nothing pending, or it was switched on already. */
  enable(userId: number, step: number): Promise<boolean>;
  /** Spends a step. False when that step, or a later one, was already used. */
  useStep(userId: number, step: number): Promise<boolean>;
  /** Drops the secret and every recovery code. False when there was nothing. */
  remove(userId: number): Promise<boolean>;
  replaceRecoveryCodes(userId: number, codeHashes: string[]): Promise<void>;
  /** Spends a recovery code. False when unknown or already used. */
  useRecoveryCode(userId: number, codeHash: string): Promise<boolean>;
  countUnusedRecoveryCodes(userId: number): Promise<number>;
}
