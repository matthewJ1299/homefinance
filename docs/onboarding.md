# Onboarding (`/welcome`)

Related: [Settings](./design-system.md), [feature-access](./feature-access.md), [database](./database.md).

## Model

New users land on a full-page setup guide at `/welcome`. `onboardingStepsFor` decides which steps each person gets.

| Heading | Purpose | Who |
|---------|---------|-----|
| Who's in the house? | Owners name the house and invite people; members see who is in it | Everyone |
| Do you want to budget? | Sets `users.home_mode` for this person only | Everyone |
| Where does your money sit? | Create accounts, with what is in them now | Everyone |
| When do you get paid? | Sets the household's budget month start day | Owners |
| What comes in each month? | Adds income and an optional monthly repeat | Budgeting on |
| What do you spend on? | Turns the household's categories on and off | Owners |
| Give every rand a job | Fixed bills are filled in; the rest is assigned by hand, or with "Spread it for me" (`BudgetService.autoAllocate`) | Budgeting on |

Payday and categories belong to the whole house, so a member finishing setup never changes them.

State is stored on `users`:

- `setup_wizard_status` — `not_started` | `in_progress` | `dismissed` | `completed`
- `setup_wizard_step` — resumable step key (`household` … `budget`)

Catalogue of step keys: `src/lib/onboarding/steps.ts`.

## Flow

- The household step never blocks: naming the house and inviting someone are both optional. It shows the same `HouseholdMembersPanel` as Settings → Household; see [multi-household.md](./multi-household.md#people-in-a-household).
- Anyone who is not an owner first sees **You've joined …**: the owner who set the house up, the budget month, and how many accounts are shared.
- First sign-in with `not_started` redirects to `/welcome` from `(app)/layout.tsx`.
- The payday step sets the **household's** budget month, not the user's, so everyone sees the same one.
- Entering the guide sets `in_progress` once; **completed users are never downgraded**.
- **Skip** sets `dismissed` and returns to the dashboard; a dismissible **Setup progress banner** links back to `/welcome`.
- **Settings → Household setup** reopens the guide for completed users without changing status until they interact.

## Bootstrap defaults

`bootstrapHouseholdDefaults` seeds categories with `defaultAmount = null` so the categories step is where real amounts are chosen. Dev seed (`db:seed`) keeps realistic amounts separately.

Plumbing categories **Splits** and **Mortgage** are hidden from the categories checklist.

## Repository / actions

- `UserRepository.getSetupWizardState` / `setSetupWizardStatus` / `setSetupWizardStep`
- `updateSetupWizardStatusAction` / `updateSetupWizardStepAction` in `user-preferences.actions.ts`
- UI: `src/components/onboarding/onboarding-flow.tsx`, `src/app/(app)/welcome/page.tsx`

The legacy modal (`SetupWizardHost` in layout) is removed; `SetupWizardLauncherCard` is replaced by **Open setup guide** in Settings.
