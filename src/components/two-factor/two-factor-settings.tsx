"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RecoveryCodes } from "@/components/two-factor/recovery-codes";
import { TwoFactorSetup } from "@/components/two-factor/two-factor-setup";
import { renewRecoveryCodes, turnOffTwoFactor } from "@/lib/actions/two-factor.actions";

type Mode = "idle" | "setup" | "renew" | "off";

export function TwoFactorSettings({
  enabled,
  recoveryCodesLeft,
  required,
}: {
  enabled: boolean;
  recoveryCodesLeft: number;
  /** Super-admins cannot turn it off. */
  required: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("idle");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function open(next: Mode) {
    setError("");
    setMode(next);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const code = String(new FormData(e.currentTarget).get("code"));
    startTransition(async () => {
      try {
        if (mode === "off") {
          const res = await turnOffTwoFactor({ code });
          if (!res.success) return setError(res.error);
          toast.success("Two-step sign-in is off.");
        } else {
          const res = await renewRecoveryCodes({ code });
          if (!res.success) return setError(res.error);
          setCodes(res.recoveryCodes);
        }
        setMode("idle");
        router.refresh();
      } catch {
        setError("We couldn't reach the server. Try again.");
      }
    });
  }

  if (codes) {
    return <RecoveryCodes codes={codes} doneLabel="I've saved them" onDone={() => setCodes(null)} />;
  }
  // Checked before `enabled`: setup finishes on its own screen of recovery codes.
  if (mode === "setup") return <TwoFactorSetup />;

  if (!enabled) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Ask for a code from an app on your phone as well as your password, so a stolen password
          isn&rsquo;t enough to get in.
        </p>
        <Button type="button" variant="outline" onClick={() => open("setup")}>
          Set up two-step sign-in
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        On. {recoveryCodesLeft} recovery {recoveryCodesLeft === 1 ? "code" : "codes"} left.
        {recoveryCodesLeft <= 2 ? " Get new ones before you run out." : ""}
        {required ? " Super-admins have to keep this on." : ""}
      </p>
      {mode === "idle" ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => open("renew")}>
            Get new recovery codes
          </Button>
          {required ? null : (
            <Button type="button" variant="ghost" onClick={() => open("off")}>
              Turn off
            </Button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="two-factor-code">
              {mode === "off" ? "Code to turn it off" : "Code to replace your recovery codes"}
            </Label>
            <Input id="two-factor-code" name="code" autoComplete="one-time-code" maxLength={20} required />
            <p className="text-xs text-muted-foreground">
              From your app, or a recovery code.
              {mode === "renew" ? " Your old recovery codes stop working." : ""}
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Checking…" : mode === "off" ? "Turn off" : "Get new codes"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => open("idle")}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
