import { auth } from "@/lib/auth";
import { getCategoryRepository, getUserRepository, getSplitGroupRepository } from "@/lib/repositories";
import { ExpenseService } from "@/lib/services/expense.service";
import { IncomeService } from "@/lib/services/income.service";
import { getDefaultBudgetMonthForUser } from "@/lib/utils/budget-month-for-user";
import { MonthPageHeader } from "@/components/layout/month-page-header";
import { ExpensesPageClient } from "@/components/expenses/expenses-page-client";


interface ExpensesPageProps {
  searchParams: Promise<{ month?: string; type?: string }>;
}

export default async function ExpensesPage({ searchParams }: ExpensesPageProps) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const currentUserId = Number(session.user.id);
  const { month: monthParam, type: typeParam } = await searchParams;
  const month = monthParam ?? (await getDefaultBudgetMonthForUser(currentUserId));
  const initialType =
    typeParam === "income" ? "income" : typeParam === "expense" ? "expense" : "all";

  const categoryRepo = getCategoryRepository();
  const userRepo = getUserRepository();
  const splitGroupRepo = getSplitGroupRepository();
  const expenseService = new ExpenseService();
  const incomeService = new IncomeService();
  const [categories, users, splitGroups, expenseResult, incomeResult] = await Promise.all([
    categoryRepo.findAll(),
    userRepo.findAll(),
    splitGroupRepo.findAll(),
    // Own rows plus rows on shared accounts -- the toggle used to ask this.
    expenseService.getByMonth(month, currentUserId, undefined, true),
    incomeService.getByMonth(month, currentUserId),
  ]);

  return (
    <div className="p-4 space-y-6 pb-24 md:pb-6">
      <MonthPageHeader title="Transactions" />
      <ExpensesPageClient
        month={month}
        currentUserId={currentUserId}
        users={users}
        categories={categories}
        splitGroups={splitGroups}
        expenses={expenseResult.expenses}
        incomeEntries={incomeResult.entries}
        initialType={initialType}
      />
    </div>
  );
}
