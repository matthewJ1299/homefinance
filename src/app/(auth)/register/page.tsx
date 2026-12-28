import Link from "next/link";
import { redirect } from "next/navigation";
import { authAnyStatus, signOut } from "@/lib/auth";
import { invitePath } from "@/lib/access/invite-token";
import { RegistrationService } from "@/lib/services/registration.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RegisterForm } from "./register-form";

function RegisterCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="leading-snug break-words">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[] }>;
}) {
  const { invite: inviteParam } = await searchParams;
  const session = await authAnyStatus();

  if (session?.user && session.user.accessStatus !== "active") redirect("/pending-approval");

  if (inviteParam === undefined) {
    if (session?.user) redirect("/dashboard");
    return (
      <RegisterCard title="Create your household">
        <p className="text-sm text-muted-foreground">
          We check each new house before it opens. Joining someone who&apos;s already here? Ask them
          for an invite link instead.
        </p>
        <RegisterForm />
      </RegisterCard>
    );
  }

  const token = typeof inviteParam === "string" ? inviteParam : "";
  const invite = token ? await new RegistrationService().findOpenInvite(token) : null;

  if (!invite) {
    return (
      <RegisterCard title="This invite doesn't work any more">
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>
            It may have been used already, cancelled, or left too long. Check that you copied the
            whole link, or ask the person who sent it for a new one.
          </p>
          {session?.user ? (
            <Link href="/dashboard" className="text-primary hover:underline">
              Back to HomeFinance
            </Link>
          ) : (
            <p>
              Not joining anyone?{" "}
              <Link href="/register" className="text-primary hover:underline">
                Set up a new house
              </Link>
              . Already have an account?{" "}
              <Link href="/login" className="text-primary hover:underline">
                Sign in
              </Link>
              .
            </p>
          )}
        </div>
      </RegisterCard>
    );
  }

  if (session?.user) {
    return (
      <RegisterCard title={`Join ${invite.householdName}`}>
        <p className="text-sm text-muted-foreground">
          You&apos;re signed in as {session.user.email}. An invite makes a new account, so sign out
          first if this one is for you or for someone else using this device.
        </p>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: invitePath(token) });
          }}
          className="flex flex-wrap items-center gap-4"
        >
          <Button type="submit">Sign out and continue</Button>
          <Link href="/dashboard" className="text-sm text-primary hover:underline">
            Stay signed in
          </Link>
        </form>
      </RegisterCard>
    );
  }

  return (
    <RegisterCard title={`Join ${invite.householdName}`}>
      <p className="text-sm text-muted-foreground">
        Make your own account to join. An administrator checks each new person before they&apos;re
        let in.
      </p>
      <RegisterForm invite={{ token, email: invite.email }} />
    </RegisterCard>
  );
}
