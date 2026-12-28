"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { safeCallbackPath } from "@/lib/access/safe-callback-path";

const REFUSED: Record<string, string> = {
  wrong_password: "Invalid email or password.",
  credentials: "Invalid email or password.",
  wrong_code: "That code didn't work. Each one works once, so wait for the next and try again.",
  locked: "Too many failed attempts. Wait 15 minutes and try again.",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackPath(searchParams.get("callbackUrl"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeNeeded, setCodeNeeded] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        code,
        redirect: false,
      });
      if (res?.error) {
        if (res.code === "code_needed") {
          setCodeNeeded(true);
          return;
        }
        setCode("");
        setError(REFUSED[res.code ?? ""] ?? "We couldn't sign you in just now. Try again.");
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-2xl">HomeFinance</CardTitle>
        <p className="text-sm text-muted-foreground">
          One place for your house&apos;s money, calendar and lists.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {codeNeeded ? (
            <div className="space-y-2">
              <Label htmlFor="code">Code from your authenticator app</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                autoFocus
                autoComplete="one-time-code"
                maxLength={20}
                aria-describedby="code-hint"
              />
              <p id="code-hint" className="text-xs text-muted-foreground">
                Lost your phone? Type one of your recovery codes instead.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <p className="text-xs text-muted-foreground">
                  Forgotten it? Ask the person who runs HomeFinance to reset it.
                </p>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full cursor-pointer" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
          {codeNeeded ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => {
                setCodeNeeded(false);
                setCode("");
                setPassword("");
                setError("");
              }}
            >
              Back
            </Button>
          ) : null}
          <p className="text-sm text-muted-foreground text-center">
            New here?{" "}
            <Link href="/register" className="text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Card className="w-full max-w-sm"><CardContent className="pt-6">Loading...</CardContent></Card>}>
      <LoginForm />
    </Suspense>
  );
}
