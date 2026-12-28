# Multi-household tenancy

## Model

- Each **user** belongs to exactly **one household** (`users.household_id` → `households.id`).
- There is **no** household switching or cross-household data sharing in the app.
- Each user is an **owner** or a **member** of their household (`users.household_role`). Existing houses got their first person as owner in migration 0055.
- **Tenant boundary** is `household_id` on domain data: categories, budgets, expenses, income, accounts, transfers, goals, mortgage rows, calendar, shared lists, Recon, AI runs, push subscriptions, splits, and related tables are scoped so one household cannot read or write another’s rows.

Related features:

- **AI, Recon and other gated features** — Entitlements are per household in `household_features`, set only by a super-admin. There is no per-user flag and no Settings toggle; see [feature-access.md](./feature-access.md).
- **Splits** — Split allocations and settlements only reference users and expenses **within the same household**. Cross-household split demos are not supported.
- **Shared lists / calendar “shared”** — “Household” here means **your** household (the tenant), not a global pool of all app users.
- **Provisioning** — New households can be created via **public self-registration** at `/register` (household starts as `approval_status = pending` until a super-admin approves) or by a global super-admin from **`/admin`**. Both paths run `bootstrapHouseholdDefaults` (default split group + categories + calendar categories). See [passwords.md](./passwords.md) for password rules.
- **Background jobs** — The notification scheduler and the daily-calendar cron route have no session, so they **iterate `households` and bind `setRequestContext({ householdId })` per household** before touching tenant repos.

## People in a household

Owners invite people from **Settings → Household** or the first onboarding step. Both render `HouseholdMembersPanel`, loaded by `loadHouseholdPanelData`.

1. An owner makes an invite, optionally tied to one email address. `HouseholdInviteService.create` returns a `/register?invite=…` link once and stores only the token's SHA-256 hash. The app sends no email: the owner passes the link on.
2. The link works once and lasts `INVITE_TTL_DAYS` (7). A house can have 10 open invites, and an owner can revoke any of them.
3. Whoever uses it registers into that house as a member with `users.account_status = 'pending'`, and a super-admin approves them before they can get in. Until then owners see them under **Waiting for approval**.

| | Owner | Member |
|---|---|---|
| See who is in the house | Yes | Yes |
| Invite, list and revoke invites, see who is waiting | Yes | No |
| Rename the house | Yes | No |
| Change the budget month start day | Yes | Yes |

The owner check is `isHouseholdOwner()` (`src/lib/access/household-owner.ts`), which reads the role resolved from the database for this request. The invite service and the rename action enforce it; hiding the controls is only presentation. Being a super-admin does not make someone an owner.

`IHouseholdRepository.listMembers` returns everyone attached to the house whatever their status. For anything that means "who lives here", such as splitting a cost, use `IUserRepository.findAll`, which leaves out people not yet approved.

## Request context and auth

- Server request context (`AsyncLocalStorage`) carries `userId`, `userName`, and **`householdId`**.
- The authenticated app layout sets context from the session. **NextAuth JWT/session** also carries `householdId` so the UI and APIs stay aligned with the DB.
- Repository methods that touch tenant data call `requireHouseholdId()` and add `WHERE household_id = ?` (or equivalent joins) so queries **fail closed** if context is missing.

## Upgrading an existing database

1. Run **`npm run db:push`** so migration `drizzle/0027_households_pg.sql` applies (creates `households`, adds `household_id` columns, backfills from existing users/data). The migration is idempotent; if an older deploy failed mid-way around `calendar_categories`, rerun `db:push` and it resumes. (`0028` adds super-admin + household feature policy, `0029` adds setup-wizard state.)
2. Legacy installs that effectively represent one shared home are backfilled into a single default household. Shared lookup data such as categories, split groups, and calendar categories stay attached to that one household instead of being duplicated per user.
3. Users should **sign out and sign in again** (or clear the session) so the JWT includes `householdId`. Old sessions without it may lack tenant context until refreshed.

## Alternatives (not implemented)

- **One deployment / database per family** — Strong isolation, no multi-tenant code; more operational overhead.
- **One person in several households** — Requires a membership table and a way to switch between houses, beyond the current “one household per user” scope.

## Implementation references

- Migrations: `drizzle/0027_households_pg.sql`, `drizzle/0028_super_admin_and_household_feature_policy_pg.sql`, `drizzle/0029_users_setup_wizard_state_pg.sql`, `drizzle/0031_user_password_management_pg.sql`, `drizzle/0032_household_approval_pg.sql`, `drizzle/0055_account_lifecycle_pg.sql` (manifest: `src/lib/db/migration-manifest.ts`, detection: `src/lib/db/migration-seed.ts`)
- Push wiring: `src/lib/db/push.ts` (ledger-backed)
- Context: `src/lib/db/request-context.ts`, `src/lib/auth/set-session-request-context.ts`
- Provisioning: `src/lib/services/registration.service.ts`, `src/lib/services/admin/admin-user-provisioning.service.ts`, `src/app/(auth)/register/page.tsx`, `src/app/admin/*`
- Household defaults: `src/lib/db/bootstrap-household-defaults.ts`
- Invites: `src/lib/services/household-invite.service.ts`, `src/lib/actions/household-invite.actions.ts`, `src/lib/access/invite-token.ts`
- Feature gate: `src/lib/features/access.ts`, `src/lib/services/feature-access.service.ts`
- Background jobs: `src/lib/services/notification-scheduler.service.ts`, `src/app/api/cron/daily-calendar-notification/route.ts`
- Seed: `src/lib/db/seed.ts` (orchestrator), `src/lib/db/seed/*.ts` modules, `src/lib/db/seed-categories.ts`, `src/lib/db/seed-users.ts`
