import Link from "next/link";
import { nowInAppTz } from "@/lib/utils/app-timezone";
import { redirect } from "next/navigation";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { auth } from "@/lib/auth";
import {
  getCategoryRepository,
  getUserRepository,
  getSharedListRepository,
  getSharedListItemRepository,
  getAdminReportingRepository,
  getHouseholdRepository,
} from "@/lib/repositories";
import { BudgetService } from "@/lib/services/budget.service";
import { resolveAiInteractiveEnabled } from "@/lib/services/feature-access.service";
import { CalendarService, type CalendarEventOccurrence } from "@/lib/services/calendar.service";
import { occurrenceCoversDate } from "@/lib/utils/calendar-occurrence";
import { AccountService } from "@/lib/services/account.service";
import { ExpenseService } from "@/lib/services/expense.service";
import { IncomeService } from "@/lib/services/income.service";
import { SplitService } from "@/lib/services/split.service";
import { buildGoalRows, goalsBehind } from "@/lib/services/finance/goal-categories";
import { formatRand } from "@/lib/utils/currency";
import { formatBudgetMonthLabel } from "@/lib/utils/date";
import {
  budgetMonthStartDayForUser,
  getDefaultBudgetMonthForUser,
  getBudgetPeriodForUserMonth,
} from "@/lib/utils/budget-month-for-user";
import { soleOtherMemberName, type HouseholdMember } from "@/lib/types/household-member";
import { AiAnalysisButton } from "@/components/dashboard/ai-analysis-button";
import { WhenDashboardTileEnabled } from "@/components/dashboard/when-dashboard-tile-enabled";
import { HomeGreetingBar } from "@/components/dashboard/home-greeting-bar";
import { EnvelopeHeroSection } from "@/components/dashboard/envelope-hero-section";
import { TodayCard, NextEventRow, type HomeEvent } from "@/components/dashboard/today-card";
import { HomeListCard, HomeListRow, type HomeList } from "@/components/dashboard/home-list-card";
import { SharedCostsCard } from "@/components/dashboard/shared-costs-card";
import { NeedsYouStream } from "@/components/dashboard/needs-you-stream";
import { buildNeedsYou } from "@/components/dashboard/needs-you-list";
import { NoBudgetCard } from "@/components/dashboard/no-budget-card";
import { CategoryRemaining } from "@/components/dashboard/category-remaining";
import { CategorySpend } from "@/components/dashboard/category-spend";
import { DashboardExpensesClient } from "@/components/dashboard/dashboard-expenses-client";
import { onboardingStepsFor } from "@/lib/onboarding/steps";
import { SetupProgressBanner } from "@/components/onboarding/setup-progress-banner";
import { BudgetMonthNotice } from "@/components/dashboard/budget-month-notice";

/** Fetched for merging with income on the transactions tile; display count is capped in the client. */
const DASHBOARD_TRANSACTIONS_EXPENSE_FETCH = 28;
const DASHBOARD_TRANSACTIONS_DISPLAY_LIMIT = 8;

const HOME_LIST_ITEMS = 4;

/** The list with the most still to do, or null when every list is finished. */
async function loadBusiestList(): Promise<HomeList | null> {
  const lists = await getSharedListRepository().findAll();
  if (lists.length === 0) return null;
  const itemRepo = getSharedListItemRepository();
  const counts = await itemRepo.countOpenItemsByListIds(lists.map((l) => l.id));
  const openOn = (id: number) => counts.get(id) ?? 0;
  const [busiest] = [...lists].sort((a, b) => openOn(b.id) - openOn(a.id));
  if (openOn(busiest.id) === 0) return null;
  const open = (await itemRepo.findByListId(busiest.id)).filter((i) => !i.completed);
  return {
    id: busiest.id,
    name: busiest.name,
    openCount: open.length,
    items: open
      .slice(0, HOME_LIST_ITEMS)
      .map(({ id, label, quantity }) => ({ id, label, quantity })),
  };
}

function toHomeEvent(o: CalendarEventOccurrence): HomeEvent {
  return {
    id: o.eventId,
    name: o.name,
    date: o.date,
    time: o.time,
    ownerId: o.createdByUserId,
    ownerName: o.createdByName,
  };
}

/** How far through the budget period today is, 0-100. */
function elapsedPctFor(period: { start: string; end: string }, today: string): number {
  const total = differenceInCalendarDays(parseISO(period.end), parseISO(period.start)) + 1;
  if (total <= 0) return 0;
  const gone = differenceInCalendarDays(parseISO(today), parseISO(period.start)) + 1;
  return Math.max(0, Math.min(100, (gone / total) * 100));
}

interface DashboardPageProps {
  searchParams: Promise<{ month?: string; page?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const userId = Number(session.user.id);
  // Budgeting is per-user and can be switched off (tracker mode). When off, Home
  // drops the envelope layer: no month-open gate, a cash/owed hero, and spend by
  // category instead of remaining. See src/lib/features/home-mode.ts.
  const isTracker = (session.user.homeMode ?? "budget") === "tracker";
  const { month: monthParam } = await searchParams;
  const month = monthParam ?? (await getDefaultBudgetMonthForUser(userId));
  const today = nowInAppTz().date;
  const period = await getBudgetPeriodForUserMonth(month, userId);

  // Onboarding is gated here for the same reason the month is, below: a
  // `redirect()` out of the shell layout into a route that shares that layout
  // leaves the client with nothing to render, so /welcome came up blank and
  // the client re-fetched it forever. Home is where every login lands.
  //
  // Read once: the progress banner further down wants the same row, and used to
  // fetch it a second time.
  const setup = await getUserRepository().getSetupWizardState(userId);
  if (setup.status === "not_started") {
    redirect("/welcome");
  }

  // The month-open gate lives here rather than in the shell.
  //
  // A layout cannot see its own pathname -- it reads an x-pathname header the
  // middleware sets -- and after the layout's own redirect that header still
  // named the page we came FROM, so /new-month failed its own exemption test
  // and redirected to itself forever. Home is where the design says this fires
  // anyway, and a page redirecting away has no such problem.
  if (monthParam == null && !isTracker) {
    const monthPending = await new BudgetService().needsMonthOpen(userId);
    if (monthPending) redirect("/new-month");
  }

  const userRepo = getUserRepository();
  const expenseService = new ExpenseService();
  const incomeService = new IncomeService();
  const accountService = new AccountService();
  const nextRangeEnd = format(addDays(parseISO(today), 30), "yyyy-MM-dd");

  const [
    categories,
    otherUsers,
    expensePage,
    incomeResult,
    balances,
    calendarOccurrences,
    budgetOverview,
    busiestList,
    accountsResult,
  ] = await Promise.all([
    getCategoryRepository().findAll(),
    userRepo.findAllExcept(userId),
    // The recent-transactions tile is a preview of the /expenses list it links
    // to: the viewer's own rows plus rows on shared accounts, across every
    // account. It used to be scoped to the main account, which hid every spend
    // filed with "No account" or on another account.
    expenseService.getByMonthPaginated(
      month,
      1,
      DASHBOARD_TRANSACTIONS_EXPENSE_FETCH,
      userId,
      undefined,
      true
    ),
    incomeService.getByMonth(month, userId),
    new SplitService().getBalances(userId),
    new CalendarService().getByDateRange(today, nextRangeEnd, userId),
    new BudgetService().getOverview(month, userId),
    loadBusiestList(),
    accountService.listAccountsForUser(userId),
  ]);
  const household = await getHouseholdRepository().getCurrent();
  const waitingForApproval = session.user.isSuperAdmin
    ? await getAdminReportingRepository().countPendingApprovals()
    : 0;

  const members: HouseholdMember[] = otherUsers.map((u) => ({ id: u.id, name: u.name }));
  const otherUserName = soleOtherMemberName(members);
  const budgetMonthStartDay = await budgetMonthStartDayForUser(userId);
  const monthLabelPretty = formatBudgetMonthLabel(month, budgetMonthStartDay);

  const hasBudget = budgetOverview.envelopeTotal > 0;
  const overspent = budgetOverview.categories.filter((c) => c.available < 0);
  const spare = [...budgetOverview.categories]
    .filter((c) => c.available > 0)
    .sort((a, b) => b.available - a.available)[0];

  const owedToYou = balances.reduce((s, b) => s + Math.max(0, b.net), 0);
  const owedByNames = balances.filter((b) => b.net > 0).map((b) => b.userName);
  const cashOnHand = accountsResult.accounts.reduce((s, a) => s + a.balance, 0);
  // Only the negative case is a row: your share of a shared shop has already
  // left the envelope, so cash sitting *above* the envelopes is not news.
  const cashShortfall = Math.max(0, budgetOverview.envelopeLeft - cashOnHand);

  const todayEvents = calendarOccurrences
    .filter((o) => occurrenceCoversDate(o, today))
    .map(toHomeEvent)
    .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  const nextOccurrence = [...calendarOccurrences]
    .filter((o) => o.date > today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""))[0];
  const nextEvent = nextOccurrence ? toHomeEvent(nextOccurrence) : null;

  // Only the budget's own rows. What is owed, on today and still to do each have
  // a card on both versions of Home, so repeating them here would say it twice.
  const needsYou = buildNeedsYou({
    // With no budget at all, every category is "over". That is one fact, not eleven.
    overspentCategories: (hasBudget ? overspent : []).map((c) => ({
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      available: c.available,
    })),
    spareCategory: spare && { categoryName: spare.categoryName, available: spare.available },
    unassigned: budgetOverview.unassigned,
    carriedOverspend: budgetOverview.carriedOverspend,
    owedToYou: [],
    todayEvents: [],
    openTasks: { count: 0, listName: "" },
    // Balance checks land in Phase 8; until an account carries a checked-at
    // date there is nothing honest to say here.
    uncheckedAccounts: [],
    // Derived from the same figures /goals shows, not from a separate table.
    // Two sources for one number is how they end up disagreeing.
    goalsBehind: goalsBehind(
      buildGoalRows(
        budgetOverview.categories.map((c) => {
          const meta = categories.find((x) => x.id === c.categoryId);
          return {
            categoryId: c.categoryId,
            categoryName: c.categoryName,
            available: c.available,
            assigned: c.assigned,
            targetMinor: meta?.targetMinor ?? null,
            targetDate: meta?.targetDate ?? null,
          };
        }),
        month
      )
    ),
    cashShortfall: hasBudget ? cashShortfall : 0,
  });

  const daysLeft = Math.max(
    0,
    differenceInCalendarDays(parseISO(period.end), parseISO(today)) + 1
  );

  const isFirstMonth =
    !isTracker && daysLeft < 10 ? await new BudgetService().isFirstMonth(month, userId) : false;

  const recent = (
    <DashboardExpensesClient
      userId={userId}
      month={month}
      categories={categories}
      otherUserName={otherUserName}
      initialExpenses={expensePage.expenses}
      incomeEntries={incomeResult.entries}
      mergedTransactionsDisplayLimit={DASHBOARD_TRANSACTIONS_DISPLAY_LIMIT}
    />
  );

  return (
    <div className="space-y-4 px-3 pt-1">
      <SetupProgressBanner
        status={setup.status}
        storedStep={setup.step}
        steps={onboardingStepsFor({
          isOwner: session.user.householdRole === "owner",
          homeMode: isTracker ? "tracker" : "budget",
        })}
      />

      {waitingForApproval > 0 ? (
        <Link
          href="/admin/approvals"
          className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm"
        >
          <span className="font-medium">
            {waitingForApproval === 1
              ? "Someone is waiting for your approval"
              : `${waitingForApproval} sign-ups are waiting for your approval`}
          </span>
          <span className="shrink-0 font-semibold text-primary">Review</span>
        </Link>
      ) : null}

      {household?.budgetMonthNoticePending && !isTracker ? (
        <BudgetMonthNotice startDay={household.budgetMonthStartDay} />
      ) : null}

      <HomeGreetingBar
        me={{ id: userId, name: String(session.user.name ?? session.user.email ?? "") }}
        members={members}
        nowIso={new Date().toISOString()}
      />

      {/* One column on a phone, in reading order. On a wide screen the family Home's
          second block sits beside its first and third rather than between them. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {isTracker ? (
          <>
            <WhenDashboardTileEnabled tile="today">
              <TodayCard today={todayEvents} next={nextEvent} />
            </WhenDashboardTileEnabled>
            <div className="space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              {busiestList ? <HomeListCard list={busiestList} /> : null}
              <SharedCostsCard
                balances={balances}
                showSettled
                facts={[
                  {
                    label: "Spent this month",
                    value: formatRand(budgetOverview.totalExpenses),
                    href: "/expenses",
                  },
                  { label: "In accounts", value: formatRand(cashOnHand), href: "/accounts" },
                ]}
              />
            </div>
            <div className="space-y-4 lg:col-start-1">
              <CategorySpend
                categories={budgetOverview.categories.map((c) => ({
                  categoryId: c.categoryId,
                  categoryName: c.categoryName,
                  spent: c.spent,
                }))}
              />
              {recent}
            </div>
          </>
        ) : (
          <>
            <div className="space-y-4">
              {hasBudget || budgetOverview.totalExpenses === 0 ? (
                <EnvelopeHeroSection
                  isShortFirstMonth={daysLeft < 10 && isFirstMonth}
                  hasHousemates={members.length > 0}
                  envelopeLeft={budgetOverview.envelopeLeft}
                  envelopeTotal={budgetOverview.envelopeTotal}
                  spent={budgetOverview.totalExpenses}
                  daysLeft={daysLeft}
                  periodLabel={monthLabelPretty}
                  elapsedPct={elapsedPctFor(period, today)}
                  figures={{
                    totalAssigned: budgetOverview.totalAssigned,
                    totalCarriedIn: budgetOverview.categories.reduce((s, c) => s + c.carriedIn, 0),
                    envelopeTotal: budgetOverview.envelopeTotal,
                    spent: budgetOverview.totalExpenses,
                    envelopeLeft: budgetOverview.envelopeLeft,
                    owedToYou,
                    unassigned: budgetOverview.unassigned,
                    owedByNames,
                  }}
                />
              ) : (
                <NoBudgetCard spent={budgetOverview.totalExpenses} periodLabel={monthLabelPretty} />
              )}
              <NeedsYouStream items={needsYou} />
              {hasBudget || budgetOverview.totalExpenses === 0 ? (
                <CategoryRemaining
                  categories={budgetOverview.categories.map((c) => ({
                    categoryId: c.categoryId,
                    categoryName: c.categoryName,
                    available: c.available,
                    assigned: c.assigned,
                    carriedIn: c.carriedIn,
                    spent: c.spent,
                    rollover: c.rollover,
                    groupName: c.groupName,
                  }))}
                />
              ) : (
                <CategorySpend categories={budgetOverview.categories} />
              )}
            </div>
            <div className="space-y-4">
              <SharedCostsCard balances={balances} />
              <WhenDashboardTileEnabled tile="today">
                <NextEventRow today={todayEvents} next={nextEvent} />
              </WhenDashboardTileEnabled>
              {busiestList ? <HomeListRow list={busiestList} /> : null}
              {recent}
              <WhenDashboardTileEnabled tile="aiAnalysis">
                <AiAnalysisButton month={month} enabled={resolveAiInteractiveEnabled()} />
              </WhenDashboardTileEnabled>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
