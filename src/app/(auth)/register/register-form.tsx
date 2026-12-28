"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { registerAction } from "@/lib/actions/register.actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/validators/register.schema";

interface RegisterFormProps {
  /** Present when joining an existing house. */
  invite?: { token: string; email: string | null };
}

export function RegisterForm({ invite }: RegisterFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    if (form.get("password") !== form.get("confirmPassword")) {
      setError("The two passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const result = await registerAction(form);
      if (!result.success) {
        setError(result.error);
        setLoading(false);
        return;
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
      return;
    }

    const signedIn = await signIn("credentials", {
      email: String(form.get("email")),
      password: String(form.get("password")),
      redirect: false,
    }).catch(() => null);
    if (!signedIn || signedIn.error) {
      setCreated(true);
      return;
    }
    router.push("/pending-approval");
    router.refresh();
  }

  if (created) {
    return (
      <div className="space-y-4 text-sm text-muted-foreground" role="status">
        <p>Your account is made, but we couldn&apos;t sign you in just now.</p>
        <Link href="/login" className="text-primary hover:underline">
          Sign in to carry on
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {invite ? (
        <input type="hidden" name="invite" value={invite.token} />
      ) : (
        <div className="space-y-2">
          <Label htmlFor="householdName">Household name</Label>
          <Input id="householdName" name="householdName" required maxLength={120} />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="name">Your name</Label>
        <Input id="name" name="name" required maxLength={120} autoComplete="name" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={invite?.email ?? undefined}
          readOnly={Boolean(invite?.email)}
          className={invite?.email ? "bg-muted" : undefined}
          aria-describedby={invite?.email ? "email-hint" : undefined}
        />
        {invite?.email ? (
          <p id="email-hint" className="text-xs text-muted-foreground">
            This invite only works for this address.
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          name="password"
          minLength={MIN_PASSWORD_LENGTH}
          required
          autoComplete="new-password"
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="text-xs text-muted-foreground">
          At least {MIN_PASSWORD_LENGTH} characters.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          required
          autoComplete="new-password"
        />
      </div>
      {/* Honeypot: anything typed here came from a script. */}
      <div className="hidden" aria-hidden="true">
        <input name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Creating your account…" : invite ? "Join" : "Register"}
      </Button>
      <p className="text-sm text-center text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
