import { auth } from "@/lib/auth";
import {
  getCategoryRepository,
  getSplitGroupRepository,
  getRecurringIncomeRepository,
  getRecurringExpenseRepository,
  getSharedListRepository,
} from "@/lib/repositories";
import { formatBudgetMonthLabel } from "@/lib/utils/date";
import {
  budgetMonthStartDayForUser,
  getDefaultBudgetMonthForUser,
} from "@/lib/utils/budget-month-for-user";
import { AccountService } from "@/lib/services/account.service";
import { CollapsibleSection } from "@/components/ui/collapsible-section";
import { CategoriesManage } from "@/components/categories/categories-manage";
import { SplitGroupsManage } from "@/components/split-groups/split-groups-manage";
import { RecurringIncomeManage } from "@/components/recurring-income/recurring-income-manage";
import { RecurringExpenseManage } from "@/components/recurring-expenses/recurring-expense-manage";
import { SharedListsManage } from "@/components/shared-lists/shared-lists-manage";
import { PushNotificationsSettings } from "@/components/push/push-notifications-settings";
import { DashboardTilesSettings } from "@/components/settings/dashboard-tiles-settings";
import { HomeModeSettings } from "@/components/settings/home-mode-settings";
import { AccountsManage } from "@/components/accounts/accounts-manage";
import { BudgetMonthRangeSettings } from "@/components/settings/budget-month-range-settings";
import { loadHouseholdPanelData } from "@/components/household/load-household-panel-data";
import { HouseholdMembersPanel } from "@/components/household/household-members-panel";
import { ExportTransactionsSettings } from "@/components/settings/export-transactions-settings";
import { ExportHouseholdSettings } from "@/components/settings/export-household-settings";
import { BudgetMaintenanceSettings } from "@/components/settings/budget-maintenance-settings";
import { OnboardingLauncherCard } from "@/components/onboarding/onboarding-launcher-card";
import { mustSetUpTwoFactor } from "@/lib/access/two-factor-policy";
import { TwoFactorService } from "@/lib/services/two-factor.service";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { toSettingsSection } from "@/components/settings/settings-sections";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { SettingsSection } from "@/components/settings/settings-section";
import { SettingsListsSection } from "@/components/settings/settings-lists-section";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const section = toSettingsSection((await searchParams).section);
  const session = await auth();
  if (!session?.user?.id) return null;
  const userId = Number(session.user.id);

  const [categories, splitGroups, recurringIncome, recurringExpenses, sharedLists] = await Promise.all([
    getCategoryRepository().findAllIncludingInactive(),
    getSplitGroupRepository().findAll(),
    getRecurringIncomeRepository().findByUserId(userId),
    getRecurringExpenseRepository().findByUserId(userId),
    getSharedListRepository().findAll(),
  ]);
  const categoriesForRecurring = await getCategoryRepository().findAll();
  const [household, accountsResult, twoFactor] = await Promise.all([
    loadHouseholdPanelData(),
    new AccountService().listAccountsVisibleToUser(userId),
    new TwoFactorService().status(userId),
  ]);
  const accountChoices = accountsResult.accounts.map((a) => ({ id: a.id, name: a.name }));
  const twoFactorRequired = mustSetUpTwoFactor({
    isSuperAdmin: session.user.isSuperAdmin === true,
    twoFactorEnabled: false,
  });

  // The day the *household* runs on -- which is what the settings action
  // writes. Showing the reader's own stale column here let one member edit a
  // number the app was not using.
  const budgetMonthStartDay = await budgetMonthStartDayForUser(userId);
  const currentMonth = await getDefaultBudgetMonthForUser(userId);

  return (
    <div className="p-4 pb-24 md:pb-6">
      <SettingsTabs
        initial={section}
        sections={{
          you: (
            <>
              <SettingsSection title="Signing in">
                <ProfileSettings
                  name={session.user.name ?? "User"}
                  email={session.user.email ?? ""}
                  twoFactor={{ ...twoFactor, required: twoFactorRequired }}
                />
              </SettingsSection>
              <SettingsSection title="How the app works for you" description="Only changes your own view.">
                <HomeModeSettings currentMode={session.user.homeMode ?? "budget"} />
                <PushNotificationsSettings />
                <DashboardTilesSettings />
                <OnboardingLauncherCard />
              </SettingsSection>
            </>
          ),
          // The month start day is here rather than under You because it is not
          // a preference: everyone in the house shares it.
          house: (
            <>
              <SettingsSection title="Your house" description="Who is in it, and the month you all use.">
                <HouseholdMembersPanel {...household} meUserId={userId} />
                <BudgetMonthRangeSettings
                  currentStartDay={budgetMonthStartDay}
                  description="This is when the month starts for everyone in the house."
                />
              </SettingsSection>
              <SettingsSection title="Categories, groups and lists" description="A change here is a change for everyone.">
                <CollapsibleSection title="Categories" defaultOpen={false}>
                  <CategoriesManage categories={categories} />
                </CollapsibleSection>

                <CollapsibleSection title="Split groups" defaultOpen={false}>
                  <p className="text-sm text-muted-foreground mb-3">
                    Groups let you separate split expenses (e.g. Home, Wedding). The default group is used when
                    none is selected.
                  </p>
                  <SplitGroupsManage groups={splitGroups} />
                </CollapsibleSection>

                <SettingsListsSection lists={sharedLists} />
              </SettingsSection>
            </>
          ),
          money: (
            <>
              <SettingsSection title="Your money" description="Your own accounts, and what repeats every month.">
                <CollapsibleSection title="Accounts" defaultOpen={false}>
                  <AccountsManage currentUserId={userId} />
                </CollapsibleSection>

                <CollapsibleSection title="Recurring income" defaultOpen={false}>
                  <p className="text-sm text-muted-foreground mb-3">
                    Income that repeats every month. Each one is added on its day, and to its account if you
                    pick one.
                  </p>
                  <RecurringIncomeManage
                    items={recurringIncome}
                    accounts={accountChoices}
                    defaultAccountId={accountsResult.primaryAccountId}
                  />
                </CollapsibleSection>

                <CollapsibleSection title="Recurring expenses" defaultOpen={false}>
                  <p className="text-sm text-muted-foreground mb-3">
                    Bills that repeat every month. Each one is added on its day, and taken from its account if
                    you pick one.
                  </p>
                  <RecurringExpenseManage
                    items={recurringExpenses}
                    categories={categoriesForRecurring}
                    accounts={accountChoices}
                    defaultAccountId={accountsResult.primaryAccountId}
                  />
                </CollapsibleSection>
              </SettingsSection>
              <SettingsSection title="Download your data">
                <ExportHouseholdSettings />
                <ExportTransactionsSettings />
              </SettingsSection>
              <SettingsSection title="Fix your budget">
                <BudgetMaintenanceSettings />
              </SettingsSection>
            </>
          ),
        }}
      />
    </div>
  );
}
