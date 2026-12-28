"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { SetupWizardAccountsStep } from "@/components/setup-wizard/steps/setup-wizard-accounts-step";
import { OnboardingStyleStep } from "@/components/onboarding/steps/onboarding-style-step";
import type { HomeMode } from "@/lib/features/home-mode";
import { OnboardingPaydayStep } from "@/components/onboarding/steps/onboarding-payday-step";
import { OnboardingIncomeStep } from "@/components/onboarding/steps/onboarding-income-step";
import { OnboardingCategoriesStep } from "@/components/onboarding/steps/onboarding-categories-step";
import { OnboardingBudgetStep } from "@/components/onboarding/steps/onboarding-budget-step";
import { OnboardingHouseholdStep } from "@/components/onboarding/steps/onboarding-household-step";
import type { HouseholdPanelData } from "@/components/household/load-household-panel-data";
import {
  ONBOARDING_STEP_DESCRIPTIONS,
  ONBOARDING_STEP_HEADINGS,
  isHiddenOnboardingCategory,
  onboardingStepsFor,
  resolveOnboardingStep,
  type OnboardingStep,
} from "@/lib/onboarding/steps";
import {
  updateBudgetMonthStartDayAction,
  updateHomeModeAction,
  updateSetupWizardStatusAction,
  updateSetupWizardStepAction,
} from "@/lib/actions/user-preferences.actions";
import type { SetupWizardStatus } from "@/lib/repositories/interfaces/user.repository";
import type { CategoryWithActive } from "@/lib/types";
import type { BudgetOverviewResult } from "@/lib/services/budget.service";
import { toast } from "sonner";

const MEMBER_HOUSEHOLD_DESCRIPTION =
  "These are the people you share costs, the calendar and lists with.";

export function OnboardingFlow(props: {
  setupStatus: SetupWizardStatus;
  storedStep: string | null;
  budgetMonthStartDay: number;
  defaultIncomeDate: string;
  categories: CategoryWithActive[];
  budgetMonth: string;
  budgetOverview: BudgetOverviewResult;
  household: HouseholdPanelData;
  meUserId: number;
  homeMode: HomeMode;
}) {
  const {
    setupStatus,
    storedStep,
    budgetMonthStartDay,
    defaultIncomeDate,
    categories,
    budgetMonth,
    budgetOverview,
    household,
    meUserId,
    homeMode,
  } = props;

  const router = useRouter();
  const [mode, setMode] = useState<HomeMode>(homeMode);
  const isOwner = household.isOwner;
  const steps = useMemo(() => onboardingStepsFor({ isOwner, homeMode: mode }), [isOwner, mode]);
  const initialStep = resolveOnboardingStep(storedStep, steps);
  const isPast = (s: OnboardingStep) => steps.indexOf(s) >= 0 && steps.indexOf(s) < steps.indexOf(initialStep);
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [accountsReady, setAccountsReady] = useState(isPast("accounts"));
  const [paydayDay, setPaydayDay] = useState(budgetMonthStartDay);
  const [incomeAdded, setIncomeAdded] = useState(isPast("income"));
  const [categoriesReady, setCategoriesReady] = useState(isPast("categories"));
  const [isPending, startTransition] = useTransition();
  const categoriesPersistRef = useRef<(() => Promise<boolean>) | null>(null);
  const startedRef = useRef(false);

  const stepIndex = steps.indexOf(step);
  const isLastStep = stepIndex === steps.length - 1;
  const progressValue = stepIndex + 1;
  // The default wording asks you to add people, which only an owner can do.
  const description =
    step === "household" && !household.isOwner
      ? MEMBER_HOUSEHOLD_DESCRIPTION
      : ONBOARDING_STEP_DESCRIPTIONS[step];

  useEffect(() => {
    if (startedRef.current) return;
    if (setupStatus === "completed") return;
    startedRef.current = true;
    if (setupStatus === "not_started") {
      startTransition(async () => {
        const result = await updateSetupWizardStatusAction("in_progress");
        if (!result.success) toast.error(result.error);
      });
    }
  }, [setupStatus]);

  const persistStep = useCallback(
    (next: OnboardingStep) => {
      startTransition(async () => {
        await updateSetupWizardStepAction(next);
      });
    },
    []
  );

  const canGoNext = useMemo(() => {
    switch (step) {
      // Naming the house and inviting someone are both optional.
      case "household":
      case "style":
        return true;
      // Only here for the calendar and lists? Then there may be no account to add.
      case "accounts":
        return accountsReady || mode === "tracker";
      // Not everyone in a house has an income, and they may still want a budget.
      case "payday":
      case "income":
        return true;
      case "categories":
        return categoriesReady;
      case "budget":
        return true;
      default: {
        const _exhaustive: never = step;
        return Boolean(_exhaustive);
      }
    }
  }, [step, mode, accountsReady, categoriesReady]);

  const skipSetup = () => {
    startTransition(async () => {
      const result = await updateSetupWizardStatusAction("dismissed");
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    });
  };

  const finishSetup = () => {
    startTransition(async () => {
      const result = await updateSetupWizardStatusAction("completed");
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      await updateSetupWizardStepAction(null);
      toast.success("Setup complete.");
      router.push("/dashboard");
      router.refresh();
    });
  };

  const goNext = async () => {
    if (step === "categories" && categoriesPersistRef.current) {
      const ok = await categoriesPersistRef.current();
      if (!ok) return;
    }

    if (step === "payday") {
      const saved = await updateBudgetMonthStartDayAction(paydayDay);
      if (!saved.success) {
        toast.error(saved.error);
        return;
      }
    }

    const next = steps[stepIndex + 1];
    if (!next) {
      finishSetup();
      return;
    }
    setStep(next);
    persistStep(next);
  };

  const chooseMode = (next: HomeMode) => {
    const previous = mode;
    setMode(next);
    startTransition(async () => {
      const result = await updateHomeModeAction(next);
      if (!result.success) {
        setMode(previous);
        toast.error(result.error);
      }
    });
  };

  const goBack = () => {
    const prev = steps[stepIndex - 1];
    if (!prev) return;
    setStep(prev);
    persistStep(prev);
  };

  return (
    <div className="mx-auto max-w-2xl w-full min-w-0 space-y-6">
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Getting started</p>
          <span className="text-xs text-muted-foreground">
            Step {stepIndex + 1} of {steps.length}
          </span>
        </div>
        <Progress value={progressValue} max={steps.length} />
        <div className="space-y-1">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{ONBOARDING_STEP_HEADINGS[step]}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </header>

      <div className="rounded-xl border bg-card p-4 sm:p-6">
        {step === "household" ? (
          <OnboardingHouseholdStep
            household={household}
            meUserId={meUserId}
          />
        ) : null}
        {step === "style" ? (
          <OnboardingStyleStep mode={mode} onChange={chooseMode} disabled={isPending} />
        ) : null}
        {step === "accounts" ? (
          <SetupWizardAccountsStep onReadyChange={setAccountsReady} />
        ) : null}
        {step === "payday" ? (
          <OnboardingPaydayStep
            day={paydayDay}
            onChange={setPaydayDay}
          />
        ) : null}
        {step === "income" ? (
          <OnboardingIncomeStep
            defaultDate={defaultIncomeDate}
            paydayDay={paydayDay}
            onIncomeAdded={() => setIncomeAdded(true)}
          />
        ) : null}
        {step === "categories" ? (
          <OnboardingCategoriesStep
            categories={categories}
            suggestUsual={setupStatus !== "completed"}
            onReadyChange={setCategoriesReady}
            onPersistRef={categoriesPersistRef}
          />
        ) : null}
        {step === "budget" ? (
          <OnboardingBudgetStep
            month={budgetMonth}
            initialOverview={budgetOverview}
            hiddenCategoryIds={categories.filter(isHiddenOnboardingCategory).map((c) => c.id)}
          />
        ) : null}
      </div>

      <footer className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pb-8">
        <Button type="button" variant="ghost" onClick={skipSetup} disabled={isPending}>
          Skip for now
        </Button>
        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={goBack}
            disabled={isPending || stepIndex === 0}
          >
            Back
          </Button>
          {isLastStep ? (
            <Button type="button" onClick={() => void goNext()} disabled={isPending || !canGoNext}>
              Finish
            </Button>
          ) : (
            <Button type="button" onClick={() => void goNext()} disabled={isPending || !canGoNext}>
              {step === "income" && !incomeAdded ? "Continue without income" : "Continue"}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
