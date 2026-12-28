import { createHash, randomBytes } from "crypto";

export const INVITE_TTL_DAYS = 7;

/** 256 bits, URL-safe. Shown once inside the link; only its hash is stored. */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function invitePath(token: string): string {
  return `/register?invite=${encodeURIComponent(token)}`;
}
