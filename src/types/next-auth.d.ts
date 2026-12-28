import "next-auth";
import type { FeatureKey } from "@/lib/features/registry";
import type { HomeMode } from "@/lib/features/home-mode";
import type { AccessStatus, HouseholdRole } from "@/lib/access/account-access";

declare module "next-auth" {
  interface User {
    id: string;
    email?: string | null;
    name?: string | null;
    /** Numeric households.id as string (JWT-friendly). */
    householdId?: string | null;
    isSuperAdmin?: boolean | null;
    usedTwoFactor?: boolean;
    passwordStamp?: string;
  }

  interface Session {
    user: {
      id: string;
      email?: string | null;
      name?: string | null;
      householdId?: string | null;
      isSuperAdmin?: boolean | null;
      /** Refreshed from DB each request; not stored on JWT. */
      featureKeys?: FeatureKey[];
      aiTier?: "free" | "paid";
      /** Per-user view preference; refreshed from DB each request, not on JWT. */
      homeMode?: HomeMode;
      /**
       * Whether this person may use the app; refreshed from DB each request.
       * `auth()` only ever returns "active" sessions -- see `authAnyStatus`.
       */
      accessStatus?: AccessStatus;
      /** True when it is the person, not their household, that is not active. */
      accessBlockedByAccount?: boolean;
      householdRole?: HouseholdRole;
      mustChangePassword?: boolean;
      /** Whether this sign-in included a two-step code. From the JWT. */
      usedTwoFactor?: boolean;
      /** From the JWT. See `passwordStamp`. */
      passwordStamp?: string;
      /** A super-admin without two-step sign-in. Their powers are off until it is on. */
      needsTwoFactorSetup?: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    email?: string | null;
    name?: string | null;
    householdId?: string | null;
    isSuperAdmin?: boolean | null;
    usedTwoFactor?: boolean;
    passwordStamp?: string;
  }
}
