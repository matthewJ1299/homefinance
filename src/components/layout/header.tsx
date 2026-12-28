import Link from "next/link";
import { auth } from "@/lib/auth";
import { OfflineIndicator } from "./offline-indicator";
import { ThemeToggle } from "./theme-toggle";
import { MobileNavMenu } from "./mobile-nav-menu";
import type { FeatureKey } from "@/lib/features/registry";
import type { HomeMode } from "@/lib/features/home-mode";

interface HeaderProps {
  featureKeys: FeatureKey[];
  isSuperAdmin: boolean;
  pendingApprovals: number;
  homeMode: HomeMode;
}

export async function Header({ featureKeys, isSuperAdmin, pendingApprovals, homeMode }: HeaderProps) {
  const session = await auth();
  return (
    <header className="sticky top-0 z-40 bg-background/90 backdrop-blur">
      <div className="flex h-14 items-center justify-between gap-2 px-4 md:px-6">
        <Link
          href="/dashboard"
          className="min-w-0 truncate font-display text-lg font-semibold tracking-tight text-foreground"
        >
          HomeFinance
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-sm text-muted-foreground md:inline">
            {session?.user?.name ?? session?.user?.email}
          </span>
          <ThemeToggle />
          <OfflineIndicator />
          <MobileNavMenu
            featureKeys={featureKeys}
            isSuperAdmin={isSuperAdmin}
            pendingApprovals={pendingApprovals}
            homeMode={homeMode}
          />
        </div>
      </div>
    </header>
  );
}
