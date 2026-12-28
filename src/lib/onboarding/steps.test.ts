import { describe, expect, it } from "vitest";
import { onboardingStepsFor, resolveOnboardingStep } from "./steps";

describe("onboardingStepsFor", () => {
  it("asks an owner who budgets everything", () => {
    expect(onboardingStepsFor({ isOwner: true, homeMode: "budget" })).toEqual([
      "household", "style", "accounts", "payday", "income", "categories", "budget",
    ]);
  });

  it("never asks a member for the whole house's settings", () => {
    const steps = onboardingStepsFor({ isOwner: false, homeMode: "budget" });
    expect(steps).toEqual(["household", "style", "accounts", "income", "budget"]);
  });

  it("skips income and the budget for someone who is only tracking", () => {
    expect(onboardingStepsFor({ isOwner: false, homeMode: "tracker" })).toEqual([
      "household", "style", "accounts",
    ]);
  });
});

describe("resolveOnboardingStep", () => {
  const member = onboardingStepsFor({ isOwner: false, homeMode: "budget" });

  it("starts at the beginning", () => {
    expect(resolveOnboardingStep(null, member)).toBe("household");
    expect(resolveOnboardingStep("nonsense", member)).toBe("household");
  });

  it("moves on from a step this person is not asked", () => {
    expect(resolveOnboardingStep("payday", member)).toBe("income");
    expect(resolveOnboardingStep("categories", member)).toBe("budget");
  });

  it("ends on the last step when there is nothing further", () => {
    const tracker = onboardingStepsFor({ isOwner: false, homeMode: "tracker" });
    expect(resolveOnboardingStep("budget", tracker)).toBe("accounts");
  });
});
