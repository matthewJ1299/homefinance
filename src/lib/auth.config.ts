import type { NextAuthConfig } from "next-auth";
import { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { getUserRepository } from "@/lib/repositories";
import { signInCallerFrom } from "@/lib/access/sign-in-caller";
import { passwordStamp } from "@/lib/access/password-stamp";
import { SignInService } from "@/lib/services/sign-in.service";

function normalizeHouseholdId(value: unknown): string | undefined {
  if (value == null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : undefined;
}

/** `code` is the only part of a refused sign-in that reaches the login form. */
class SignInRefused extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

const PUBLIC_AUTH_PATHS = new Set(["/login", "/register"]);

const APP_PREFIXES = [
  "/dashboard",
  "/calendar",
  "/lists",
  "/budget",
  "/expenses",
  "/income",
  "/recon",
  "/splits",
  "/what-i-owe",
  "/budget-ai-report",
  "/accounts",
  "/mortgage",
  "/goals",
  "/summary",
  "/reports",
  "/how-this-works",
  "/new-month",
  "/settings",
  "/add",
  "/pending-approval",
  "/welcome",
  "/change-password",
  "/set-up-two-factor",
];

function isAppRoute(pathname: string): boolean {
  return APP_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const pathname = nextUrl.pathname;
      const isLoggedIn = !!auth?.user?.id;

      if (!isLoggedIn) {
        if (PUBLIC_AUTH_PATHS.has(pathname)) return true;
        if (isAppRoute(pathname) || pathname.startsWith("/admin")) return false;
        return true;
      }

      if (pathname === "/login" || pathname === "/register") {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      // After your own password change, so the browser you did it in stays signed
      // in. A browser can send this too, but only the server can make a stamp
      // that matches, and nothing else in the payload is read.
      if (trigger === "update" && typeof session?.user?.passwordStamp === "string") {
        token.passwordStamp = session.user.passwordStamp;
      }
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        const normalizedHouseholdId =
          "householdId" in user ? normalizeHouseholdId(user.householdId) : undefined;
        if (normalizedHouseholdId !== undefined) {
          token.householdId = normalizedHouseholdId;
        }
        if ("isSuperAdmin" in user && user.isSuperAdmin != null) {
          token.isSuperAdmin = user.isSuperAdmin === true;
        }
        token.usedTwoFactor = user.usedTwoFactor === true;
        token.passwordStamp = user.passwordStamp;
      }
      if (normalizeHouseholdId(token.householdId) == null && token.id != null) {
        const userId = Number(token.id);
        if (Number.isFinite(userId)) {
          try {
            token.householdId = normalizeHouseholdId(await getUserRepository().getHouseholdId(userId));
          } catch {
            // Leave token unchanged; auth() will remain unauthorized for tenant-scoped data.
          }
        }
      }
      token.householdId = normalizeHouseholdId(token.householdId);
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id);
        session.user.usedTwoFactor = token.usedTwoFactor === true;
        session.user.passwordStamp =
          typeof token.passwordStamp === "string" ? token.passwordStamp : undefined;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
        const normalizedHouseholdId = normalizeHouseholdId(token.householdId);
        if (normalizedHouseholdId !== undefined) {
          session.user.householdId = normalizedHouseholdId;
        } else {
          delete session.user.householdId;
        }
        if (token.isSuperAdmin != null) {
          session.user.isSuperAdmin = token.isSuperAdmin === true;
        }
      }
      return session;
    },
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        code: { label: "Code", type: "text" },
      },
      async authorize(credentials, request) {
        const { email, password, code } = credentials ?? {};
        if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
          return null;
        }
        const result = await new SignInService().signIn(
          signInCallerFrom(email, request.headers),
          password,
          typeof code === "string" ? code : ""
        );
        if (result.status !== "ok") throw new SignInRefused(result.status);
        const { user, usedTwoFactor } = result;
        return {
          id: String(user.id),
          email: user.email,
          name: user.name,
          householdId: normalizeHouseholdId(user.householdId),
          isSuperAdmin: user.isSuperAdmin,
          usedTwoFactor,
          passwordStamp: passwordStamp(user.passwordHash),
        };
      },
    }),
  ],
};
