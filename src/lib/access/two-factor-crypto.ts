import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const ALG = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

function key(): Buffer {
  const secret = process.env.TWO_FACTOR_ENCRYPTION_KEY || process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("Set TWO_FACTOR_ENCRYPTION_KEY or AUTH_SECRET (16+ characters) for two-step sign-in.");
  }
  // Prefixed so this key differs from any other derived from AUTH_SECRET.
  return createHash("sha256").update(`two-factor:${secret}`, "utf8").digest();
}

/** Bound to the user, so a stored secret copied onto another row will not decrypt. */
export function encryptTotpSecret(userId: number, secret: string): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALG, key(), iv).setAAD(Buffer.from(String(userId)));
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([iv, data, cipher.getAuthTag()]).toString("base64url");
}

export function decryptTotpSecret(userId: number, payload: string): string {
  const buf = Buffer.from(payload, "base64url");
  const decipher = createDecipheriv(ALG, key(), buf.subarray(0, IV_LEN), { authTagLength: TAG_LEN })
    .setAAD(Buffer.from(String(userId)))
    .setAuthTag(buf.subarray(buf.length - TAG_LEN));
  return Buffer.concat([
    decipher.update(buf.subarray(IV_LEN, buf.length - TAG_LEN)),
    decipher.final(),
  ]).toString("utf8");
}
