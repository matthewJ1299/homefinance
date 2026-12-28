/**
 * Turns off two-step sign-in for one person, and lifts any sign-in block on them.
 * For when no super-admin can get in to do it from the admin area.
 * Use: npm run auth:reset-2fa -- someone@example.com
 */
import {
  getAdminAuditRepository,
  getSignInAttemptRepository,
  getTwoFactorRepository,
  getUserRepository,
} from "@/lib/repositories";
import { withTransaction } from "./index";

async function main(): Promise<string> {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run auth:reset-2fa -- someone@example.com");
  const user = await getUserRepository().findByEmailForAuth(email);
  if (!user) throw new Error(`Nobody has an account with the email ${email}.`);

  const wasOn = await withTransaction(async () => {
    await getSignInAttemptRepository().clearFailures(user.email.trim().toLowerCase());
    if (!(await getTwoFactorRepository().remove(user.id))) return false;
    await getAdminAuditRepository().record({
      actorUserId: null,
      action: "user.two_factor_reset",
      householdId: user.householdId,
      targetUserId: user.id,
      detail: "Two-step sign-in reset from the server",
    });
    return true;
  });
  return wasOn
    ? `Two-step sign-in is off for ${user.name}. Their password alone signs them in now.` +
        (user.isSuperAdmin ? " As a super-admin they will be asked to set it up again." : "")
    : `${user.name} did not have two-step sign-in on. Any sign-in block has been lifted.`;
}

main()
  .then((message) => {
    console.log(message);
    process.exit(0);
  })
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
