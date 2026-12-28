import Link from "next/link";
import { auth } from "@/lib/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getSignInAttemptRepository } from "@/lib/repositories";
import { FAILURES_BEFORE_LOCK, SIGN_IN_WINDOW_MINUTES } from "@/lib/services/sign-in-guard.service";
import { formatDisplayDateTime } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

const SHOWN = 100;

/** Opening it marks it read for this admin only, as the feedback screen does. */
export default async function AdminSignInsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const adminId = Number(session.user.id);
  const repo = getSignInAttemptRepository();
  const [alerts, unseen] = await Promise.all([
    repo.listAlertsForAdmin(SHOWN),
    repo.countUnseenAlerts(adminId),
  ]);
  await repo.markAlertsSeen(adminId);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Failed sign-ins"
        description={`After ${FAILURES_BEFORE_LOCK} failed attempts, sign-in for that email is blocked from that IP address for up to ${SIGN_IN_WINDOW_MINUTES} minutes, and it's noted here. Passwords are never recorded.`}
      />
      <div className="rounded-lg border bg-card">
        {alerts.length === 0 ? (
          <EmptyState message="Nothing to report." />
        ) : (
          <ul className="divide-y text-sm">
            {alerts.map((alert, index) => (
              <li key={alert.id} className="space-y-1 px-4 py-3">
                <p className="flex flex-wrap items-center gap-x-2">
                  <span className="break-all font-medium">{alert.email}</span>
                  {index < unseen ? (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                      New
                    </span>
                  ) : null}
                </p>
                <p>
                  {alert.failures} failed attempts.{" "}
                  {alert.reason === "code"
                    ? "The password was right but the code was wrong, so someone may know this password."
                    : "Wrong password."}
                </p>
                <p className="text-muted-foreground">
                  {alert.userName ? (
                    <>
                      {alert.userName}
                      {" · "}
                      <Link
                        href={`/admin/houses/${alert.householdId}`}
                        className="text-primary hover:underline"
                      >
                        {alert.householdName}
                      </Link>
                    </>
                  ) : (
                    "Nobody has an account with this email"
                  )}
                </p>
                <p className="break-words text-xs text-muted-foreground">
                  {formatDisplayDateTime(alert.createdAt)} · IP address {alert.ip}
                </p>
                <p className="break-words text-xs text-muted-foreground">
                  {alert.userAgent ?? "Browser not given"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
