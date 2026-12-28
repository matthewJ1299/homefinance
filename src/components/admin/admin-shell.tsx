"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

function NavLink({
  href,
  label,
  badge = 0,
  badgeLabel = "unread",
}: {
  href: string;
  label: string;
  /** Unread count. Zero renders nothing rather than a "0". */
  badge?: number;
  badgeLabel?: string;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={cn(
        "relative shrink-0 whitespace-nowrap text-sm font-medium px-3 py-2 rounded-md",
        isActive ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent"
      )}
    >
      {label}
      {badge > 0 ? (
        <span
          // Announced rather than left as decoration: a bare number next to a
          // link tells a screen reader nothing about what it counts.
          aria-label={`${badge} ${badgeLabel}`}
          className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[0.6875rem] font-semibold leading-none text-destructive-foreground tabular-nums"
        >
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

export function AdminShell({
  children,
  unreadFeedback = 0,
  pendingApprovals = 0,
  newSignInAlerts = 0,
}: {
  children: React.ReactNode;
  unreadFeedback?: number;
  pendingApprovals?: number;
  newSignInAlerts?: number;
}) {
  return (
    <div className="min-h-screen bg-background">
      <div className="border-b">
        <div className="mx-auto max-w-6xl px-4 pt-3 pb-1 sm:py-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-4">
            <span className="font-semibold">Admin</span>
            <Link
              href="/dashboard"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Back to app
            </Link>
          </div>
          {/* Scrolls sideways on a phone; the badge that matters comes first. */}
          <nav aria-label="Admin" className="-mx-4 flex items-center gap-1 overflow-x-auto px-4">
            <NavLink
              href="/admin/approvals"
              label="Approvals"
              badge={pendingApprovals}
              badgeLabel="waiting"
            />
            <NavLink href="/admin/houses" label="Houses" />
            <NavLink href="/admin/users" label="Users" />
            <NavLink href="/admin/features" label="Features" />
            <NavLink href="/admin/feedback" label="Feedback" badge={unreadFeedback} />
            <NavLink
              href="/admin/sign-ins"
              label="Sign-ins"
              badge={newSignInAlerts}
              badgeLabel="new"
            />
            <NavLink href="/admin/activity" label="Activity" />
            <NavLink href="/admin/queries" label="Queries" />
          </nav>
        </div>
      </div>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}

