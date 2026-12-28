import { auth } from "@/lib/auth";
import { setRequestContextFromSession } from "@/lib/auth/set-session-request-context";
import { requireSuperAdmin } from "@/lib/db/request-context";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminReportingRepository, getSignInAttemptRepository } from "@/lib/repositories";
import { FeedbackService } from "@/lib/services/feedback.service";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.mustChangePassword === true) {
    redirect("/change-password");
  }

  if (session.user.needsTwoFactorSetup === true) {
    redirect("/set-up-two-factor");
  }

  setRequestContextFromSession(session);
  try {
    requireSuperAdmin();
  } catch {
    redirect("/dashboard");
  }

  // Read here rather than on each page, so the badges are on screen from
  // whichever admin page they happen to be looking at.
  const [unreadFeedback, pendingApprovals, newSignInAlerts] = await Promise.all([
    new FeedbackService().unreadCountFor(Number(session.user.id)),
    getAdminReportingRepository().countPendingApprovals(),
    getSignInAttemptRepository().countUnseenAlerts(Number(session.user.id)),
  ]);

  return (
    <AdminShell
      unreadFeedback={unreadFeedback}
      pendingApprovals={pendingApprovals}
      newSignInAlerts={newSignInAlerts}
    >
      {children}
    </AdminShell>
  );
}

