import { ErrorBoundary } from "@/components/ui/error-boundary";
import { FeedbackProvider } from "@/components/feedback/feedback-context";
import { Header } from "./header";
import { BottomNav } from "./bottom-nav";
import { DesktopSidebar } from "./desktop-sidebar";
import { PushSubscriptionRepair } from "@/components/push/push-subscription-repair";
import { AddSheetProvider } from "@/components/add/add-sheet-context";
import type { AddSheetData } from "@/components/add/load-add-sheet-data";
import type { FeatureKey } from "@/lib/features/registry";
import type { HomeMode } from "@/lib/features/home-mode";
import type { HouseholdMember } from "@/lib/types/household-member";
import { PeopleProvider } from "@/components/people/people-context";

interface AppShellProps {
  children: React.ReactNode;
  featureKeys: FeatureKey[];
  isSuperAdmin: boolean;
  /** People and houses waiting for a super-admin. Zero for everyone else. */
  pendingApprovals: number;
  homeMode: HomeMode;
  userId: number;
  /** Everyone in the house, including the reader. Gives each person their colour. */
  household: HouseholdMember[];
  /** Null while the household has no budget yet; the centre button then routes. */
  addSheetData: AddSheetData | null;
}

export function AppShell({
  children,
  featureKeys,
  isSuperAdmin,
  pendingApprovals,
  homeMode,
  userId,
  household,
  addSheetData,
}: AppShellProps) {
  return (
    <PeopleProvider me={household.find((m) => m.id === userId) ?? null} household={household}>
    <AddSheetProvider data={addSheetData}>
    <FeedbackProvider>
    <div className="min-h-screen flex flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>
      {/*
        Each piece of shell chrome is contained on its own. These render from the
        layout, above the page segment, so an uncaught throw here would otherwise
        skip `(app)/error.tsx` entirely and replace the whole app with the
        full-page `global-error` fallback.
      */}
      <ErrorBoundary name="PushSubscriptionRepair">
        <PushSubscriptionRepair />
      </ErrorBoundary>
      <ErrorBoundary name="Header">
        <Header
          featureKeys={featureKeys}
          isSuperAdmin={isSuperAdmin}
          pendingApprovals={pendingApprovals}
          homeMode={homeMode}
        />
      </ErrorBoundary>
      <div className="flex flex-1">
        <ErrorBoundary name="DesktopSidebar">
          <DesktopSidebar
            featureKeys={featureKeys}
            isSuperAdmin={isSuperAdmin}
            pendingApprovals={pendingApprovals}
            homeMode={homeMode}
          />
        </ErrorBoundary>
        <main id="main" tabIndex={-1} className="outline-none flex-1 min-w-0 pb-28 md:pb-10">
          <div className="mx-auto w-full max-w-6xl px-1 sm:px-4 md:px-6">
            {children}
          </div>
        </main>
      </div>
      <ErrorBoundary name="BottomNav">
        <BottomNav hasAddSheet={addSheetData != null} homeMode={homeMode} />
      </ErrorBoundary>
    </div>
    </FeedbackProvider>
    </AddSheetProvider>
    </PeopleProvider>
  );
}
