import NextAuth from "next-auth";
import type { Session } from "next-auth";
import { authConfig } from "./auth.config";
import { setRequestContextFromSession } from "./auth/set-session-request-context";
import { getUserRepository } from "./repositories";
import { resolveAccess } from "./access/account-access";
import { mustSetUpTwoFactor } from "./access/two-factor-policy";

const nextAuth = NextAuth({
  ...authConfig,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  trustHost: true,
});

export const { handlers, signIn, signOut, unstable_update: updateSession } = nextAuth;

const baseAuth = nextAuth.auth;

/**
 * Bind the request context (userId, householdId, isSuperAdmin) from a resolved
 * session. Server Components inherit this through the React `cache()` holder;
 * route handlers and server actions must also call
 * `setRequestContextFromSession` themselves (see request-context.ts).
 *
 * Tenant scope and the super-admin flag are read from the **database**, not the
 * JWT: the token is issued for 30 days and is never refreshed, so trusting it
 * would mean an admin revoking super-admin (or moving a user to another
 * household) had no effect until the user signed out. The DB read is one
 * indexed lookup by primary key.
 */
/** False when the session must not be honoured at all. */
async function bindContextFromSession(session: Session | null): Promise<boolean> {
  if (!session?.user?.id) return true;
  const userId = Number(session.user.id);
  if (Number.isFinite(userId)) {
    try {
      const authState = await getUserRepository().getAuthState(userId);
      // Signed in before two-step was switched on, so this browser never proved
      // it. Turning it on signs every other device out.
      if (authState?.twoFactorEnabled && !session.user.usedTwoFactor) return false;
      // Signed in with a password that has since been changed or reset.
      if (authState && authState.passwordStamp !== session.user.passwordStamp) return false;
      if (authState?.householdId != null) {
        session.user.householdId = String(authState.householdId);
      } else {
        // User row is gone, or household_id is still NULL pre-migration: fail
        // closed so tenant-scoped repositories throw instead of leaking rows.
        delete session.user.householdId;
      }
      session.user.needsTwoFactorSetup = authState != null && mustSetUpTwoFactor(authState);
      session.user.isSuperAdmin =
        authState?.isSuperAdmin === true && !session.user.needsTwoFactorSetup;
      session.user.featureKeys = authState?.featureKeys ?? [];
      session.user.aiTier = authState?.aiTier ?? "free";
      session.user.homeMode = authState?.homeMode ?? "budget";
      session.user.householdRole = authState?.householdRole ?? "member";
      session.user.accessStatus = authState ? resolveAccess(authState) : "suspended";
      session.user.accessBlockedByAccount = authState?.accountStatus !== "active";
      // No tenant scope for someone who may not use the app, so a code path
      // that forgets to check still cannot read or write a row.
      if (session.user.accessStatus !== "active") delete session.user.householdId;
      session.user.mustChangePassword = authState?.mustChangePassword === true;
    } catch {
      // DB unreachable: nothing can be verified, so grant no tenant scope and no
      // privilege. Trusting the token here would let a suspended account back in
      // whenever this one read failed and the next succeeded.
      delete session.user.householdId;
      session.user.isSuperAdmin = false;
      session.user.needsTwoFactorSetup = false;
      session.user.featureKeys = [];
      session.user.aiTier = "free";
      session.user.homeMode = "budget";
      session.user.householdRole = "member";
      session.user.accessStatus = "active";
      session.user.accessBlockedByAccount = false;
      session.user.mustChangePassword = false;
    }
  }
  setRequestContextFromSession(session);
  return true;
}

/**
 * The session whatever its access status, for the few screens that must talk to
 * someone who is not (or no longer) allowed in: the app layout, which redirects
 * them, and the status page, which tells them why. Everything else uses `auth()`.
 */
export async function authAnyStatus(): Promise<Session | null> {
  const session = await (baseAuth as () => Promise<Session | null>)();
  return (await bindContextFromSession(session)) ? session : null;
}

/**
 * Drop-in replacement for NextAuth's `auth`.
 *
 * Returns null for anyone who is not active, so every page, action and route
 * handler that checks for a session is also checking approval and suspension.
 * The gate used to live only in the app layout, which left the API open to an
 * account nobody had approved.
 *
 * The no-argument form (session fetch
 * from a Server Component, route handler, or server action) also binds request
 * context. All other overloads — `auth(req, ctx)` route wrapper and
 * `auth(middleware)` — pass straight through untouched.
 */
export const auth = ((...args: unknown[]) => {
  if (args.length === 0) {
    return authAnyStatus().then((session) =>
      session?.user?.accessStatus === "active" ? session : null
    );
  }
  // @ts-expect-error - forward the route-handler / middleware overloads verbatim
  return baseAuth(...args);
}) as typeof baseAuth;
