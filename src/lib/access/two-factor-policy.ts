/**
 * Super-admins must use two-step sign-in. ADMIN_TWO_FACTOR_OPTIONAL=1 lifts that
 * for local development and the E2E suite; never set it on a real server.
 */
export function mustSetUpTwoFactor(input: {
  isSuperAdmin: boolean;
  twoFactorEnabled: boolean;
}): boolean {
  if (process.env.ADMIN_TWO_FACTOR_OPTIONAL === "1") return false;
  return input.isSuperAdmin && !input.twoFactorEnabled;
}
