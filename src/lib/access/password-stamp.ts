import { createHmac } from "crypto";

/**
 * Changes whenever the password does. A session carries the stamp from when it
 * was made, so a session older than the current password no longer matches.
 * Keyed, so it says nothing about the hash and cannot be made up.
 */
export function passwordStamp(passwordHash: string): string {
  const key = `password-stamp:${process.env.AUTH_SECRET ?? ""}`;
  return createHmac("sha256", key).update(passwordHash).digest("base64url").slice(0, 22);
}
