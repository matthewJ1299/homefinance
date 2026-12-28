import Link from "next/link";
import { nowInAppTz } from "@/lib/utils/app-timezone";
import { getHomeMode } from "@/lib/features/access";
import { auth } from "@/lib/auth";
import {
  getAccountRepository,
  getCategoryRepository,
  getHouseholdRepository,
  getUserRepository,
} from "@/lib/repositories";
import { JoinedHouseholdIntro } from "@/components/onboarding/joined-household-intro";
import { loadHouseholdPanelData } from "@/components/household/load-household-panel-data";
import { BudgetService } from "@/lib/services/budget.service";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import {
  getDefaultBudgetMonthForUser,
  getBudgetPeriodForUserMonth,
} from "@/lib/utils/budget-month-for-user";
import { pickQuickAddDateForBudgetPeriod } from "@/lib/utils/date";

export default async function WelcomePage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const userId = Number(session.user.id);
  const userRepo = getUserRepository();
  const budgetMonth = await getDefaultBudgetMonthForUser(userId);

  const [setup, categories, budgetOverview, budgetMonthStartDay, household, accounts] = await Promise.all([
    userRepo.getSetupWizardState(userId),
    getCategoryRepository().findAllIncludingInactive(),
    new BudgetService().getOverview(budgetMonth, userId),
    getHouseholdRepository().getBudgetMonthStartDay(),
    loadHouseholdPanelData(),
    getAccountRepository().findAllVisibleToUser(userId),
  ]);

  // Someone joining an existing house arrives to a budget month, shared
  // accounts and possibly a mortgage that are already decided. Their first run
  // is not the person's who set it up.
  const isJoiner = !household.isOwner && household.members.length > 1;
  const setUpBy = household.members.find((m) => m.role === "owner");

  const today = nowInAppTz().date;
  const budgetPeriod = await getBudgetPeriodForUserMonth(budgetMonth, userId);
  const defaultIncomeDate = pickQuickAddDateForBudgetPeriod(today, budgetPeriod);

  return (
    <div className="mx-auto max-w-2xl p-4 pb-16">
      {isJoiner && setup.status !== "completed" ? (
        <JoinedHouseholdIntro
          householdName={household.householdName}
          setUpByName={setUpBy?.name ?? "Someone else"}
          budgetMonthStartDay={budgetMonthStartDay}
          sharedAccountCount={accounts.filter((a) => a.isShared).length}
        />
      ) : null}
      <OnboardingFlow
        setupStatus={setup.status}
        storedStep={setup.step}
        budgetMonthStartDay={budgetMonthStartDay}
        defaultIncomeDate={defaultIncomeDate}
        categories={categories}
        budgetMonth={budgetMonth}
        budgetOverview={budgetOverview}
        household={household}
        meUserId={userId}
        homeMode={getHomeMode()}
      />
      {setup.status === "completed" ? (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Setup is complete.{" "}
          <Link href="/dashboard" className="text-primary hover:underline">
            Back to Home
          </Link>
        </p>
      ) : null}
    </div>
  );
}
