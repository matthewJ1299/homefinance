import { authAnyStatus, signOut } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getUserRepository } from "@/lib/repositories";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckAgainButton } from "./check-again-button";
import { statusCopy } from "./status-copy";

export default async function PendingApprovalPage() {
  const session = await authAnyStatus();
  if (!session?.user) {
    redirect("/login");
  }

  const status = session.user.accessStatus ?? "suspended";
  if (status === "active") {
    redirect("/dashboard");
  }

  const byAccount = session.user.accessBlockedByAccount === true;
  const copy = statusCopy(status, byAccount);
  const note = await getUserRepository().getAccessNote(
    Number(session.user.id),
    byAccount ? "account" : "household"
  );

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="leading-snug">{copy.title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-muted-foreground">
        {note ? <p className="text-foreground">They said: “{note}”</p> : null}
        {copy.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <CheckAgainButton />
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <Button type="submit" variant="secondary">
              Sign out
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
