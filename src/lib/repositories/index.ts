import { CategoryRepository } from "./sql/category.repository";
import { ExpenseRepository } from "./sql/expense.repository";
import { IncomeRepository } from "./sql/income.repository";
import { UserRepository } from "./sql/user.repository";
import { SplitAllocationRepository } from "./sql/split-allocation.repository";
import { ExpenseParticipantRepository } from "./sql/expense-participant.repository";
import { ReconRuleRepository } from "./sql/recon-rule.repository";
import { SplitSettlementRepository } from "./sql/split-settlement.repository";
import type { ICategoryRepository } from "./interfaces/category.repository";
import type { IExpenseRepository } from "./interfaces/expense.repository";
import type { IIncomeRepository } from "./interfaces/income.repository";
import type { IUserRepository } from "./interfaces/user.repository";
import type { ISplitAllocationRepository } from "./interfaces/split-allocation.repository";
import type { IExpenseParticipantRepository } from "./interfaces/expense-participant.repository";
import type { IReconRuleRepository } from "./interfaces/recon-rule.repository";
import type { ISplitSettlementRepository } from "./interfaces/split-settlement.repository";
import type { ISplitGroupRepository } from "./interfaces/split-group.repository";
import type { IRecurringIncomeRepository } from "./interfaces/recurring-income.repository";
import type { IRecurringExpenseRepository } from "./interfaces/recurring-expense.repository";
import { SplitGroupRepository } from "./sql/split-group.repository";
import { RecurringIncomeRepository } from "./sql/recurring-income.repository";
import { RecurringExpenseRepository } from "./sql/recurring-expense.repository";
import { BudgetRepository } from "./sql/budget.repository";
import { MortgageRepository } from "./sql/mortgage.repository";
import type { IBudgetRepository } from "./interfaces/budget.repository";
import type { IMortgageRepository } from "./interfaces/mortgage.repository";
import type { ICalendarEventRepository } from "./interfaces/calendar-event.repository";
import type { ICalendarCategoryRepository } from "./interfaces/calendar-category.repository";
import { CalendarEventRepository } from "./sql/calendar-event.repository";
import { CalendarCategoryRepository } from "./sql/calendar-category.repository";
import type { ISharedListRepository } from "./interfaces/shared-list.repository";
import type { ISharedListItemRepository } from "./interfaces/shared-list-item.repository";
import type { IPushSubscriptionRepository } from "./interfaces/push-subscription.repository";
import type { ISentReminderRepository } from "./interfaces/sent-reminder.repository";
import { SharedListRepository } from "./sql/shared-list.repository";
import { SharedListItemRepository } from "./sql/shared-list-item.repository";
import { PushSubscriptionRepository } from "./sql/push-subscription.repository";
import { SentReminderRepository } from "./sql/sent-reminder.repository";
import type { IAccountRepository } from "./interfaces/account.repository";
import type { IAccountTransactionRepository } from "./interfaces/account-transaction.repository";
import type { ITransferRepository } from "./interfaces/transfer.repository";
import type { IGoalRepository } from "./interfaces/goal.repository";
import type { IGoalContributionRepository } from "./interfaces/goal-contribution.repository";
import { AccountRepository } from "./sql/account.repository";
import { AccountTransactionRepository } from "./sql/account-transaction.repository";
import { TransferRepository } from "./sql/transfer.repository";
import { GoalRepository } from "./sql/goal.repository";
import { GoalContributionRepository } from "./sql/goal-contribution.repository";
import type { IReconGraphConnectionRepository } from "./interfaces/recon-graph-connection.repository";
import type { IReconImportItemRepository } from "./interfaces/recon-import-item.repository";
import type { IVendorCategoryMappingRepository } from "./interfaces/vendor-category-mapping.repository";
import { ReconGraphConnectionRepository } from "./sql/recon-graph-connection.repository";
import { ReconImportItemRepository } from "./sql/recon-import-item.repository";
import { VendorCategoryMappingRepository } from "./sql/vendor-category-mapping.repository";
import type { IAIAnalysisRunRepository } from "./interfaces/ai-analysis-run.repository";
import { AIAnalysisRunRepository } from "./sql/ai-analysis-run.repository";
import type { IAIAnalysisRunMessageRepository } from "./interfaces/ai-analysis-run-message.repository";
import { AIAnalysisRunMessageRepository } from "./sql/ai-analysis-run-message.repository";
import type { IAIAnalysisRunApplicationRepository } from "./interfaces/ai-analysis-run-application.repository";
import { AIAnalysisRunApplicationRepository } from "./sql/ai-analysis-run-application.repository";
import type { INoteRepository } from "./interfaces/note.repository";
import { NoteRepository } from "./sql/note.repository";
import type { IHouseholdRepository } from "./interfaces/household.repository";
import { HouseholdRepository } from "./sql/household.repository";
import type { IHouseholdFeatureRepository } from "./interfaces/household-feature.repository";
import { HouseholdFeatureRepository } from "./sql/household-feature.repository";
import type { IFeedbackRepository } from "./interfaces/feedback.repository";
import { FeedbackRepository } from "./sql/feedback.repository";

import type { IHouseholdInviteRepository } from "./interfaces/household-invite.repository";
import { HouseholdInviteRepository } from "./sql/household-invite.repository";
import type { IAdminAuditRepository } from "./interfaces/admin-audit.repository";
import { AdminAuditRepository } from "./sql/admin-audit.repository";
import type { IAdminHouseholdRepository } from "./interfaces/admin-household.repository";
import { AdminHouseholdRepository } from "./sql/admin-household.repository";
import type { IAdminReportingRepository } from "./interfaces/admin-reporting.repository";
import { AdminReportingRepository } from "./sql/admin-reporting.repository";
import type { IAdminUserRepository } from "./interfaces/admin-user.repository";
import { AdminUserRepository } from "./sql/admin-user.repository";

import type { ITwoFactorRepository } from "./interfaces/two-factor.repository";
import { TwoFactorRepository } from "./sql/two-factor.repository";
import type { ISignInAttemptRepository } from "./interfaces/sign-in-attempt.repository";
import { SignInAttemptRepository } from "./sql/sign-in-attempt.repository";

let twoFactorRepo: ITwoFactorRepository | null = null;
let signInAttemptRepo: ISignInAttemptRepository | null = null;
let householdInviteRepo: IHouseholdInviteRepository | null = null;
let adminAuditRepo: IAdminAuditRepository | null = null;
let adminHouseholdRepo: IAdminHouseholdRepository | null = null;
let adminReportingRepo: IAdminReportingRepository | null = null;
let adminUserRepo: IAdminUserRepository | null = null;
let feedbackRepo: IFeedbackRepository | null = null;
let categoryRepo: ICategoryRepository | null = null;
let expenseRepo: IExpenseRepository | null = null;
let incomeRepo: IIncomeRepository | null = null;
let userRepo: IUserRepository | null = null;
let splitAllocationRepo: ISplitAllocationRepository | null = null;
let expenseParticipantRepo: IExpenseParticipantRepository | null = null;
let reconRuleRepo: IReconRuleRepository | null = null;
let splitSettlementRepo: ISplitSettlementRepository | null = null;
let splitGroupRepo: ISplitGroupRepository | null = null;
let recurringIncomeRepo: IRecurringIncomeRepository | null = null;
let recurringExpenseRepo: IRecurringExpenseRepository | null = null;
let budgetRepo: IBudgetRepository | null = null;
let mortgageRepo: IMortgageRepository | null = null;
let calendarEventRepo: ICalendarEventRepository | null = null;
let calendarCategoryRepo: ICalendarCategoryRepository | null = null;
let sharedListRepo: ISharedListRepository | null = null;
let sharedListItemRepo: ISharedListItemRepository | null = null;
let pushSubscriptionRepo: IPushSubscriptionRepository | null = null;
let sentReminderRepo: ISentReminderRepository | null = null;
let accountRepo: IAccountRepository | null = null;
let accountTransactionRepo: IAccountTransactionRepository | null = null;
let transferRepo: ITransferRepository | null = null;
let goalRepo: IGoalRepository | null = null;
let goalContributionRepo: IGoalContributionRepository | null = null;
let reconGraphConnectionRepo: IReconGraphConnectionRepository | null = null;
let reconImportItemRepo: IReconImportItemRepository | null = null;
let vendorCategoryMappingRepo: IVendorCategoryMappingRepository | null = null;
let aiAnalysisRunRepo: IAIAnalysisRunRepository | null = null;
let aiAnalysisRunMessageRepo: IAIAnalysisRunMessageRepository | null = null;
let aiAnalysisRunApplicationRepo: IAIAnalysisRunApplicationRepository | null = null;
let noteRepo: INoteRepository | null = null;
let householdRepo: IHouseholdRepository | null = null;
let householdFeatureRepo: IHouseholdFeatureRepository | null = null;

export function getFeedbackRepository(): IFeedbackRepository {
  if (!feedbackRepo) feedbackRepo = new FeedbackRepository();
  return feedbackRepo;
}

export function getCategoryRepository(): ICategoryRepository {
  if (!categoryRepo) categoryRepo = new CategoryRepository();
  return categoryRepo;
}

export function getExpenseRepository(): IExpenseRepository {
  if (!expenseRepo) expenseRepo = new ExpenseRepository();
  return expenseRepo;
}

export function getIncomeRepository(): IIncomeRepository {
  if (!incomeRepo) incomeRepo = new IncomeRepository();
  return incomeRepo;
}

export function getUserRepository(): IUserRepository {
  if (!userRepo) userRepo = new UserRepository();
  return userRepo;
}

export function getReconRuleRepository(): IReconRuleRepository {
  if (!reconRuleRepo) reconRuleRepo = new ReconRuleRepository();
  return reconRuleRepo;
}

export function getExpenseParticipantRepository(): IExpenseParticipantRepository {
  if (!expenseParticipantRepo) expenseParticipantRepo = new ExpenseParticipantRepository();
  return expenseParticipantRepo;
}

export function getSplitAllocationRepository(): ISplitAllocationRepository {
  if (!splitAllocationRepo) splitAllocationRepo = new SplitAllocationRepository();
  return splitAllocationRepo;
}

export function getSplitSettlementRepository(): ISplitSettlementRepository {
  if (!splitSettlementRepo) splitSettlementRepo = new SplitSettlementRepository();
  return splitSettlementRepo;
}

export function getSplitGroupRepository(): ISplitGroupRepository {
  if (!splitGroupRepo) splitGroupRepo = new SplitGroupRepository();
  return splitGroupRepo;
}

export function getRecurringIncomeRepository(): IRecurringIncomeRepository {
  if (!recurringIncomeRepo) recurringIncomeRepo = new RecurringIncomeRepository();
  return recurringIncomeRepo;
}

export function getRecurringExpenseRepository(): IRecurringExpenseRepository {
  if (!recurringExpenseRepo) recurringExpenseRepo = new RecurringExpenseRepository();
  return recurringExpenseRepo;
}

export function getBudgetRepository(): IBudgetRepository {
  if (!budgetRepo) budgetRepo = new BudgetRepository();
  return budgetRepo;
}

export function getMortgageRepository(): IMortgageRepository {
  if (!mortgageRepo) mortgageRepo = new MortgageRepository();
  return mortgageRepo;
}

export function getCalendarEventRepository(): ICalendarEventRepository {
  if (!calendarEventRepo) calendarEventRepo = new CalendarEventRepository();
  return calendarEventRepo;
}

export function getCalendarCategoryRepository(): ICalendarCategoryRepository {
  if (!calendarCategoryRepo) calendarCategoryRepo = new CalendarCategoryRepository();
  return calendarCategoryRepo;
}

export function getSharedListRepository(): ISharedListRepository {
  if (!sharedListRepo) sharedListRepo = new SharedListRepository();
  return sharedListRepo;
}

export function getSharedListItemRepository(): ISharedListItemRepository {
  if (!sharedListItemRepo) sharedListItemRepo = new SharedListItemRepository();
  return sharedListItemRepo;
}

export function getPushSubscriptionRepository(): IPushSubscriptionRepository {
  if (!pushSubscriptionRepo) pushSubscriptionRepo = new PushSubscriptionRepository();
  return pushSubscriptionRepo;
}

export function getSentReminderRepository(): ISentReminderRepository {
  if (!sentReminderRepo) sentReminderRepo = new SentReminderRepository();
  return sentReminderRepo;
}

export function getAccountRepository(): IAccountRepository {
  if (!accountRepo) accountRepo = new AccountRepository();
  return accountRepo;
}

export function getAccountTransactionRepository(): IAccountTransactionRepository {
  if (!accountTransactionRepo)
    accountTransactionRepo = new AccountTransactionRepository();
  return accountTransactionRepo;
}

export function getTransferRepository(): ITransferRepository {
  if (!transferRepo) transferRepo = new TransferRepository();
  return transferRepo;
}

export function getGoalRepository(): IGoalRepository {
  if (!goalRepo) goalRepo = new GoalRepository();
  return goalRepo;
}

export function getGoalContributionRepository(): IGoalContributionRepository {
  if (!goalContributionRepo) goalContributionRepo = new GoalContributionRepository();
  return goalContributionRepo;
}

export function getReconGraphConnectionRepository(): IReconGraphConnectionRepository {
  if (!reconGraphConnectionRepo) reconGraphConnectionRepo = new ReconGraphConnectionRepository();
  return reconGraphConnectionRepo;
}

export function getReconImportItemRepository(): IReconImportItemRepository {
  if (!reconImportItemRepo) reconImportItemRepo = new ReconImportItemRepository();
  return reconImportItemRepo;
}

export function getVendorCategoryMappingRepository(): IVendorCategoryMappingRepository {
  if (!vendorCategoryMappingRepo) vendorCategoryMappingRepo = new VendorCategoryMappingRepository();
  return vendorCategoryMappingRepo;
}

export function getAIAnalysisRunRepository(): IAIAnalysisRunRepository {
  if (!aiAnalysisRunRepo) aiAnalysisRunRepo = new AIAnalysisRunRepository();
  return aiAnalysisRunRepo;
}

export function getAIAnalysisRunMessageRepository(): IAIAnalysisRunMessageRepository {
  if (!aiAnalysisRunMessageRepo) aiAnalysisRunMessageRepo = new AIAnalysisRunMessageRepository();
  return aiAnalysisRunMessageRepo;
}

export function getAIAnalysisRunApplicationRepository(): IAIAnalysisRunApplicationRepository {
  if (!aiAnalysisRunApplicationRepo)
    aiAnalysisRunApplicationRepo = new AIAnalysisRunApplicationRepository();
  return aiAnalysisRunApplicationRepo;
}

export function getNoteRepository(): INoteRepository {
  if (!noteRepo) noteRepo = new NoteRepository();
  return noteRepo;
}

export function getHouseholdRepository(): IHouseholdRepository {
  if (!householdRepo) householdRepo = new HouseholdRepository();
  return householdRepo;
}

export function getHouseholdFeatureRepository(): IHouseholdFeatureRepository {
  if (!householdFeatureRepo) householdFeatureRepo = new HouseholdFeatureRepository();
  return householdFeatureRepo;
}


export function getHouseholdInviteRepository(): IHouseholdInviteRepository {
  if (!householdInviteRepo) householdInviteRepo = new HouseholdInviteRepository();
  return householdInviteRepo;
}

export function getAdminAuditRepository(): IAdminAuditRepository {
  if (!adminAuditRepo) adminAuditRepo = new AdminAuditRepository();
  return adminAuditRepo;
}

export function getAdminHouseholdRepository(): IAdminHouseholdRepository {
  if (!adminHouseholdRepo) adminHouseholdRepo = new AdminHouseholdRepository();
  return adminHouseholdRepo;
}

export function getAdminReportingRepository(): IAdminReportingRepository {
  if (!adminReportingRepo) adminReportingRepo = new AdminReportingRepository();
  return adminReportingRepo;
}

export function getAdminUserRepository(): IAdminUserRepository {
  if (!adminUserRepo) adminUserRepo = new AdminUserRepository();
  return adminUserRepo;
}

export function getTwoFactorRepository(): ITwoFactorRepository {
  if (!twoFactorRepo) twoFactorRepo = new TwoFactorRepository();
  return twoFactorRepo;
}

export function getSignInAttemptRepository(): ISignInAttemptRepository {
  if (!signInAttemptRepo) signInAttemptRepo = new SignInAttemptRepository();
  return signInAttemptRepo;
}
