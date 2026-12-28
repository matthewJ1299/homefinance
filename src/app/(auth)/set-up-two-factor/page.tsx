import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TwoFactorSetup } from "@/components/two-factor/two-factor-setup";

/** Where a super-admin without two-step sign-in lands. Everyone else uses Settings. */
export default async function SetUpTwoFactorPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.needsTwoFactorSetup !== true) redirect("/dashboard");

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="leading-snug">Set up two-step sign-in</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Your account can manage every house, so it needs a code from an app on your phone as well
          as your password.
        </p>
        <TwoFactorSetup />
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <Button type="submit" variant="ghost" size="sm">
            Sign out
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
