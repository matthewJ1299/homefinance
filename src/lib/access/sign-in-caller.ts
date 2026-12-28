import { clientIpFromForwardedFor } from "@/lib/access/registration-limits";
import type { SignInCaller } from "@/lib/services/sign-in-guard.service";

export function signInCallerFrom(email: string, headers: Pick<Headers, "get">): SignInCaller {
  return {
    email,
    ip: clientIpFromForwardedFor(headers.get("x-forwarded-for")) ?? "this server",
    userAgent: headers.get("user-agent"),
  };
}
