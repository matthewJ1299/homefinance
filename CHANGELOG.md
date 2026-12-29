# Changelog

## [Unreleased]

### Added — choose the list on Home

**Show on Home**, in any list, puts it on your own Home. Until you choose, Home shows the oldest list. It used to show whichever had the most left to do, and nothing once every list was finished. Migration `0062` adds the column that records the choice.

### Changed — the open suggestions from the UX review

- **Home without a budget** asks whether you want one, or just want to track, instead of showing a negative figure and every category in red. Your spending by category is there either way.
- **The first budget** fills in fixed bills and leaves the rest for you to assign. It used to divide your income evenly between everything. "Spread it for me" no longer adds to fixed bills when they are all you have.
- **A short first month** says when it ends rather than dividing the money by the days left.
- **Accounts and Transactions** have the same look as Home. Accounts opens on a total, and "primary" is now "main". Transactions shows your share beside full amounts, and Home says it counts your share only.
- **Settings** is in three parts: You, House, and Money and data. `/settings?section=house` links to one.
- **A new event** asks for a name, date and time. Everything else is under "Repeat, reminders and more".
- **Reports** opens with your usual month and biggest categories as well as the chart.
- The month switcher is beside the title everywhere. On phones, messages appear above the menu bar instead of over the title. Small links are easier to tap.

### Added — "How much do you actually have?" when a month starts

The New month screen opens with your accounts. Type what the bank shows, for any of them or none. If it doesn't match, say why: a spend you forgot, money you didn't log, what was there before you started, or "I don't know", which becomes one visible Unaccounted line. Entries are dated to the month that is ending, so its leftovers and overspends are right before they carry over.

Money that never got a job used to disappear when the month turned. It now shows as "Left from last month", with a tick box to use it. It is off unless you tick it. Migration `0061` adds the column that records the choice.

A balance check that finds *more* money than expected now records it as income, so it can be given a job. It used to sit in the Unaccounted category, where nobody would spend it. See `docs/new-month.md`.

### Fixed — the rest of the review findings

Money:

- **Regular bills and income** are recorded on their day, for everyone. They used to appear only when a budget month was opened, all at once and never against an account. A template can now name an account. See `docs/recurring.md`.
- **Bond payments** count on the Mortgage page again, one per person for their share, and follow the spend when it is edited or deleted. The Add sheet had stopped recording them. Earlier ones that were missed can be added from the Mortgage page.
- **Accounts have a starting balance**, when you add them or from Check balance. It never counts as a spend. Checking a new account used to put its whole balance in your budget.
- **A spend's account** can be changed after saving, and changing the amount of your own spend now changes your budget too.
- **Goals** measure what a month needs from where the month started, so they no longer say "on track" near the end when they are not. A goal with no date is never late.
- **A category with the same amount every month** can be set to zero for one month.
- **Bank emails** are accepted once, however fast you tap.

Setting up:

- People joining a house are no longer asked for the payday or categories, which belong to everyone. Finishing setup used to change both for the whole house.
- Everyone is asked whether they want to budget. Those who don't skip income and the budget.
- The first budget is not spread into Splits, Mortgage or Unaccounted.

Everything else:

- "At event time" reminders are sent. Monthly events no longer show before they start. Events can have an expected cost.
- Super-admins see waiting approvals on Home and in the menu, and can give a reason when they reject or suspend.
- Passwords can be shown while typing. "Today" is South African time everywhere. Dialogs sit in the middle of a phone screen. Rows wrap at large text sizes. Database errors are no longer shown to people.

From the persona review:

- Home said "You've assigned more than you have" when the truth was overspending, and the Mortgage page said the smaller payer pays more. Both now say what happened.
- Reports named a category by its number when nothing had been spent in it.
- Shared costs lists only spends you paid for or have a share in. In a house of three, what the other two share stays between them.
- With budgeting off, the Add sheet no longer shows what is left in a budget.
- Setup: Continue saves the payday, income and (without a budget) accounts are optional, the menu bar no longer covers the buttons, and pay already in a stated balance is not added again.
- A "Skip to content" link for keyboards, text that follows the browser's text size, and in and out in different colours on the Reports chart.

Migrations `0058` to `0060` add columns and work out each template's next date. Nothing is deleted.

### Fixed — repayments put both budgets out

Paying someone back wrote new income for them **and** a negative spend in one of their categories, though their budget had only ever taken their own share. R 500 repaid made R 1 000 appear. A repayment now returns the money and nothing else: it is listed as "Repayment" and left out of income totals, the budget and reports.

- **Undo works.** Deleting a repayment always failed, because the records were removed in an order the database refuses.
- **The settle sheet** showed the payer's own categories and then changed the other person's. It now says what happens to the payer's budget, and can record which account the money left. If it does, the other person's main account is credited too.
- **Only the person who owes** is offered Settle.
- **Editing** a repayment can no longer push it past what is owed.
- **The statement** now always agrees with the balance. A part-payment used to hide what was still owed.

Migration `0057` removes the negative "Repaid by …" spends already written. Category totals for those months go up by that much, which is the correct figure. Leftovers already carried into a later month are not recalculated. See `docs/shared-costs.md`.

### Fixed — privacy between people in the same house

Knowing the id of someone's record was enough to change it. A housemate could edit or delete another person's spends and income through `/api/expenses/[id]` and `/api/income/[id]`, tick items on a personal list, open or change a personal calendar event, and file a spend against a private account. The two routes had no callers and are gone; the rest is now checked in the repositories.

The household export gave any member everyone's income and private spending, which the welcome screen promises will not happen, and `/api/summary/trends` added up the whole house's income. The trends are now your own, and the export holds the exporter's own records plus what the house shares. See `docs/export.md`.

Changing or resetting a password now signs out every other device. **Everyone has to sign in once after this deploys.**

### Security — Next.js, next-auth and the image endpoint

Next.js moves from 15.5.12 to 15.5.31 and next-auth from 5.0.0-beta.30 to beta.32, which clears the critical advisories against both. `package.json` now sets those as the lowest versions allowed. The app does not use `next/image`, so its public `/_next/image` endpoint is switched off. Remove `images.unoptimized` from `next.config.ts` if you ever need it, and update `sharp` first.

### Changed — new look, and a Home that fits how you use it

New colours, fonts, navigation and small illustrations, in light and dark, on phone and desktop. With budgeting on, Home opens on what is left to spend. With it off, Home opens on today's events and your busiest list, with money below. The calendar has List and Month views, each person has their own colour, and lists can be ticked and added to from the overview. No feature was added or removed, and there is no migration. Screens other than Home, Calendar and Lists keep their layout. See `docs/design-system.md`.

### Fixed — custom border colours were ignored

A global border rule sat outside any CSS layer, so it overrode every border colour set on a component. It is now in the base layer.

### Added — two-step sign-in, sign-in limits and alerts

Sign-in can ask for a code from an authenticator app. It is required for super-admins and optional for everyone else. Five failed sign-ins for an email from one IP address block it there for up to 15 minutes, note it in `/admin/sign-ins` and push to super-admins. Passwords are never recorded. `npm run auth:reset-2fa -- <email>` is the way back in when no admin can help. Sign-in previously had no limit at all. See `docs/two-factor.md`.

### Fixed — opening a list or an admin house sometimes did nothing

In production builds about one click in eight was dropped: the server answered, but the page never changed. Both item pages sat inside a loading boundary that was already on screen, so the router had to hold the old page until the new one was ready and sometimes never switched. Each now has its own `loading.tsx`. Give any new `[id]` page under an index page the same.

### Fixed — unapproved accounts could use the API

Approval was checked only in the app layout. A pending or rejected account was redirected away from pages, but could still read and write its own household through API routes and server actions. `auth()` now returns no session for anyone who is not active, so every entry point is closed, and a suspension applies on the next request. Sign-in also ignores the case an email address is typed in.

### Added — invites, approvals queue and tenant management

House owners can invite people with a link that works once and lasts 7 days. Everyone new still waits for a super-admin, whether they start a house or join one. `/admin` opens on an approvals queue; houses and people can be suspended and reinstated, generated passwords are shown once, and every admin change is recorded. The last active super-admin and a house's last active owner cannot be removed. Migration `0055` makes the longest-standing member of each existing house its owner. See `docs/registration.md`, `docs/multi-household.md` and `docs/admin-portal.md`.

### Fixed — "Spread it for me" gave every category one cent

The past spending totals it weighs by came back from Postgres as text, so adding them joined them into one enormous number. Every category's share rounded down to nothing, each got a single leftover cent, and the rest stayed unassigned. The totals are now converted to numbers.

### Added — recon Out vs In, and the bank message on a decision row

**Need a decision** treated every bank line as a spend and opened the Add sheet immediately, so you could not see the email and you could not tell a deposit from a purchase. A tap now opens the same **Fetched mail detail** dialog as the Description cell on the pending table (from, subject, received, full body). **File it** is on that dialog; it opens the Add sheet on **Spend** or **Income** according to the sign.

Amounts are labelled **Out** or **In**, not only coloured. The parsers used to store an absolute value, so every historical row stays Out until you re-sync. New inflows (deposit / credited / salary, and similar) are stored negative. A minus on the amount line is still a debit (Out) — that is how ABSA writes purchases. Expense rules do not auto-place inflows, and inflows are not matched as expense duplicates. Filing still writes a positive amount into expenses or income.

### Added — edit recon merchant rules

**Your rules** was a list with only Remove. A rule you cannot correct is one you delete. Tapping a rule now opens a sheet for the three things it actually stores: how it matches (exact or contains), the merchant text, the category, and who shares the next matching spend. Contains is a first-class choice there — that is how "Woolworths Claremont 4471" becomes "woolworths" without SQL. Remove lives in the same sheet, behind a confirm, because it is not the default job of the list.

Edit is an `UPDATE` of that row. If the new merchant+kind pair already belongs to another of your rules, it is refused rather than merged — `times_used` would otherwise mean two histories. Creating from **Do this every time** is still an upsert on the same pair, which is the right behaviour when you are re-teaching the same merchant from an accept.

Writes go through `ReconRuleService` so the action is not doing roster and category checks itself.

### Fixed — recon "Do this every time" crashed after the rule was already written

Accepting a bank row and saving a merchant rule ran `INSERT recon_rules … ON CONFLICT DO UPDATE`, then asked `lastInsertId()` for the new id. The Postgres client treated every `ON CONFLICT` as having nothing to return, so it never attached `RETURNING id`, and `lastInsertId()` threw `No previous INSERT in this context`. The row was committed; the server action was not wrapped, so Next reported it as an unhandled error and bulk accept stopped. Upserts that update a row now return their id the same way a plain INSERT does. The recon-rule actions go through `authedAction`, so a later repository failure is a toast rather than a crash.

### Fixed — Coolify / standalone boot (`Cannot find module …/lib/db/index`)

Production `instrumentation.ts` used `webpackIgnore` and a relative `./lib/db/index` import. Next compiles that file to `.next/server/instrumentation.js`, so Node looked for `/app/.next/server/lib/db/index`, which standalone never copies. The image printed Ready, then looped `Failed to prepare server`. Node boot work is now `src/instrumentation-node.ts`, loaded at runtime with `tsx` (`webpackIgnore` still keeps `pg` / `web-push` out of the Edge instrumentation compiler — bundling that graph is what fails the production build). The runner image copies `src/` and `tsconfig.json` so `@/*` resolves. Schema push in the entrypoint was already succeeding; this only unblocks the Next process.

### Added — in-app feedback

People can say what is wrong without leaving the screen it happened on, and a
super-admin reads it in one place.

- **"Send feedback" in the nav** (desktop sidebar and the mobile menu) opens a
  modal with free text. A button rather than a route: navigating to a feedback
  page would lose the screen the person wants to talk about, which is the one
  thing the report needs.
- **Failures offer to become a report.** A genuine failure shows a toast with a
  **"Tell us"** action; taking it opens the same modal with the error text shown
  read-only and "what were you trying to do" already filled in — asking someone
  to remember what they just did is how you get "it broke".
- **`/admin/feedback`** lists everything across every household, newest first,
  with a **New** marker on what arrived since that admin last looked, and an
  unread count on the Admin nav item. Per-admin: one super-admin reading the
  list does not clear the badge for another. The count is read *before* the
  marker moves, so the screen says "1 new" on the visit that clears it rather
  than the visit after.
- **Stored per report:** the text, the person and their household, what they
  were attempting, the route they were on, the error that prompted it, and
  whether it came from the menu or a failure — an error-raised report is a bug
  report, a menu-raised one is usually a suggestion, and that is worth knowing
  before reading.

Migration `0052_feedback_pg.sql`, following the conventions added earlier in this
release: a composite tenant foreign key on `(user_id, household_id)`, CHECK
constraints on `source` and on non-empty body, and indexes for both read shapes.

**Which failures offer to become a report.** `authedAction` now marks a failure
`reportable` when it came from an exception rather than a rule the person broke.
Validation ("Pick a day between 1 and 28") gets a plain toast; an unexpected
failure gets the affordance. Deciding this on the server is the only place it is
actually known — a call site cannot tell the two apart from `{ success: false }`.
Crashes contained by an `ErrorBoundary` and uncaught promise rejections raise it
automatically, so the coverage does not depend on remembering.

**One thing worth knowing:** the toast is published a task late, because Sonner
does not replay toasts created before its `<Toaster>` subscribes — an error
caught during hydration fires in the same commit that mounts it, and the first
version of this was silently dropping exactly the toasts it existed to show.

### Fixed — the shell's hydration crash

- **`useOfflineQueue` read `navigator.onLine` during render.** Guarded by
  `typeof navigator !== "undefined"`, which is exactly the server/client branch
  React's hydration error names: the server has no `navigator` so it rendered
  `true` and `OfflineIndicator` returned `null`, while a client reporting `false`
  rendered a span. One extra DOM node on the client failed hydration, tore down
  the shell, and left React's Suspense reveal script looking for a marker that no
  longer existed — surfacing as `Cannot read properties of null (reading
  'parentNode')`. Both errors had this single cause. The initial state is now the
  server-safe `true`, corrected by the effect that was already there.
  Next's dev overlay pointed at `mobile-nav-menu.tsx`, which is the *next*
  element after the missing node rather than the culprit.

### Added — errors are contained instead of fatal

- **`ErrorBoundary`** (`src/components/ui/error-boundary.tsx`) — a named,
  logging React error boundary with an optional fallback (defaulting to nothing,
  because replacing the header with an error card is worse than the header being
  briefly absent).
- **The shell's chrome is individually contained** — `Header`, `DesktopSidebar`,
  `BottomNav`, `PushSubscriptionRepair` and the `AddSheet` each sit in their own
  boundary. These render from the *layout*, above the page segment, so an
  uncaught throw skipped `(app)/error.tsx` entirely and replaced the whole app
  with the full-page `global-error` fallback. Verified by injecting a throw into
  the `Header` server component: the header vanished and every other part of the
  app kept working, with `[Header] crashed and was contained` in the console.

### Added — the database now enforces its own rules

Three structural migrations. Each was dry-run against real data first; two of the
checks would have failed as originally written, and the validation is what caught
them.

- **Tenancy is a database guarantee** (`0048_tenant_composite_fks_pg.sql`) — every
  tenant-scoped foreign key was two independent constraints: a pointer to a parent
  row, and separately a `household_id`. Nothing stopped an expense in household A
  referencing a category in household B; only `requireHouseholdId()` did, and one
  query was found skipping it. **57 composite foreign keys** on
  `(fk_column, household_id)` make the cross-tenant reference unrepresentable.
  `ON DELETE SET NULL (col)` (Postgres 15+ column lists) so `household_id` is never
  nulled. Excluded on purpose: `household_features.granted_by_user_id`, which points
  at the granting super-admin and is legitimately cross-household — 56 rows would
  have failed.
- **The ledger's polymorphic pointer got real foreign keys**
  (`0049_ledger_typed_references_pg.sql`, tightened by `0051`) — `reference_type` /
  `reference_id` carried no FK, so the database could not cascade a delete and every
  call site had to remember. It didn't: deleting a spend, deleting an income, and
  editing either amount each desynced the account balance a different way. Typed
  `expense_id` / `income_id` / `transfer_id` columns with `ON DELETE CASCADE` make
  the invariant hold whether or not a call site remembers. Backfilled 135 / 21 / 30
  rows, none orphaned; 5 untyped rows (opening balances, balance-check adjustments)
  are legitimate and permitted.
- **Domain constraints** (`0050_domain_check_constraints_pg.sql`) — **9 → 33 CHECK
  constraints**. Thirteen TEXT columns carried a closed set of values with nothing
  enforcing it. Each set is the *union* of what the code writes and what the rows
  hold, because those differ: the code writes `notes.linked_type = 'shared_list_item'`
  which no row has yet, and rows hold `recon_import_items.parse_type = 'debit'` which
  the code no longer writes. A constraint built from either source alone would have
  rejected valid writes. Also: ISO date/month formats, `budget_month_start_day`
  between 1 and 28, positive transfer amounts, and a transfer's two accounts being
  distinct.

Date format checks use `[0-9]` rather than `\d`: `\d` matched **zero** of 147
correctly-formatted rows on this server, so the constraint as first written would
have rejected every row and failed the migration.

### Fixed — the same ledger bug in three more places

Found by tracing the money paths the original audit missed.

- **`IncomeService` had the identical defect to `ExpenseService`** — `create` was
  not atomic, and `delete` left the ledger credit behind, inflating the account
  permanently.
- **Neither expense nor income synced the ledger on edit** — correcting an amount
  moved the row on screen and left the account on the old figure, so the balance
  drifted by the difference on every correction. New
  `updateAmountByReference` on the repository, called inside the update transaction.
- **`transferBetweenAccounts` wrote three rows with no transaction** — a failure
  between the debit and the credit destroys money outright. It is the one operation
  where a partial write breaks conservation.
- **`withTransaction` is now re-entrant** — `BudgetAiApplyService` wraps a loop that
  calls `BudgetService.transfer`, which opened its own transaction: the inner writes
  took a second pooled client, committed independently, and survived a rollback of
  the outer. A nested call now joins the open transaction.
- **The integration fixture never cleaned up `transfers`**, so any test creating one
  broke teardown on `transfers_from_account_id_fkey` — the asymmetric cascade policy
  (`account_transactions` cascades, `transfers` blocks) made real.

### Fixed

- **Deleting a spend left its ledger row, so account balances stayed wrong forever** — `ExpenseService.create` writes an `account_transactions` debit when a spend is filed against an account; nothing removed it, and the repository had no delete method at all. Because `reference_type`/`reference_id` is a polymorphic pointer with no foreign key, the database could not cascade it either. New `deleteByReference`, called from `ExpenseService.delete` inside the same transaction as the delete. To count existing orphans: `SELECT count(*), sum(amount) FROM account_transactions at WHERE at.reference_type = 'expense' AND NOT EXISTS (SELECT 1 FROM expenses e WHERE e.id = at.reference_id);`
- **Account balances were strings wearing a `number` type** — `SUM()` over a `BIGINT` column returns `NUMERIC`, which node-pg hands back as a string. Home's cash-on-hand concatenated its accounts instead of adding them, available credit came out as `"50000-20000"`, and the delete button's `balance !== 0` guard never matched. `getBalance` now runs through `coerceBigInt`.
- **Core mutations were not atomic** — `ExpenseService.create` was four sequential writes followed by three best-effort compensating deletes, each swallowed with `.catch(() => {})`, so a failed compensation left a half-written spend and said nothing. Creation, deletion, and the settlement delete path now run in `withTransaction`.
- **`deleteBySplitGroupId` deleted one row** — `LIMIT 1`, which was only correct because the current model writes one expense per split UUID. Replaced with `findIdsBySplitGroupId` plus `ExpenseService.deleteBySplitGroup`, which removes every row in the group and each one's ledger entry.
- **The cron endpoint was public when `CRON_SECRET` was unset** — `if (secret) { ...check... }` skipped the check entirely rather than refusing. It now returns 503.
- **A database blip could kill the process** — `new Pool({ connectionString })` had no `error` listener, and node-pg emits `error` on the Pool when an idle client fails (a Postgres restart or failover). Added, along with `max`, `connectionTimeoutMillis`, `idleTimeoutMillis`, `statement_timeout` and optional SSL, all env-tunable.
- **One repository query failed open** — `findOwedToPayerInPeriod` was the only method in the SQL layer that neither called `requireHouseholdId()` nor filtered `household_id`. `BudgetService.getUserNamesForTransfers` had the same shape in raw SQL; it moved to `UserRepository.namesByIds`, tenant-scoped.
- **Every query logged its parameters to stdout** — expense notes, names, email addresses and amounts, unconditionally, on every page render. Gated by `DB_LOG` (`off` / `summary` / `verbose`); production defaults to `summary`, which never prints values.
- **Half the server actions could throw** — ten of twenty action files had no `try`, so a repository error surfaced as an opaque Next.js error instead of a toast and skipped the optimistic rollback. New `authedAction` wrapper does auth, request context and the failure contract in one place, and keeps raw Postgres text out of the browser in production.
- **`updateSetupWizardStatusAction` had no runtime check** — the TypeScript union is erased, and a server action is a public HTTP surface. Added `isSetupWizardStatus`.
- **Two buttons shared one accessible name on Home** — the quick-add launcher and the bottom bar's centre button both announced "Add a spend". Both `<nav>` landmarks are now named, which also unblocked three E2E specs failing on a strict-mode locator violation.

### Added

- **Hot-path indexes** (`0046_hot_path_indexes_pg.sql`) — `expenses`, `income`, `split_allocations`, `split_settlements`, `calendar_events`, `shared_lists`, `shared_list_items`, `mortgage_payments`, `recurring_*`, `budget_transfers` and `users` had **zero** indexes beyond their primary keys, while every query leads with `household_id`. 22 indexes drawn from the actual predicates in `src/lib/repositories/sql/*`. Plain `CREATE INDEX`, because `push.ts` is transactional and `CONCURRENTLY` cannot run inside a transaction — the lock is milliseconds at current row counts and would not be later.
- **`categories.semantic_key`** (`0047_category_semantic_key_pg.sql`) — behaviour was keyed off the display name (`category.name === "Splits"` routed a spend into settlement logic), so renaming a category silently disabled the feature with no error. `splits` / `mortgage` / `unaccounted` are now stable identities, backfilled from the names the code matched on, with a name fallback for rows the backfill cannot reach.
- **`GET /api/health`** — unauthenticated readiness probe reporting whether the process can reach Postgres. 200 or 503, and nothing about the schema or the data.
- **`global-error.tsx`** — the route-group boundaries cannot catch a failure in the root layout; that case previously fell through to Next's stock page.
- **Advisory locks** (`src/lib/db/advisory-lock.ts`) — every replica runs the in-process scheduler, so `runDailySummary` sent N copies of the 9am summary from N containers (the per-event reminders were already protected by the `sent_reminders` unique index). Both jobs now take a try-lock per tick and the loser skips. `db:push` takes a blocking one, so containers starting together queue rather than race on DDL.
- **Migration manifest drift test** — `MIGRATION_FILES` is the sole ordering authority and deliberately not numeric, so a forgotten entry meant the migration simply never ran and surfaced later as a missing column in production. Now a failing unit test.
- **Ledger and atomicity integration tests** — `src/__tests__/integration/expense-ledger.integration.test.ts`, including a guard for `lastInsertId` inside a transaction.

### Changed

- **The budget read path no longer writes** — `getOverview` persisted allocation rows on every call, and it is called from Home, Budget, Goals and the AI service, so two concurrent page loads raced on the same rows. Materialising is now `openMonth`'s job, in one transaction. `openMonth` also stopped running a second full `getOverview` purely for that side effect.
- **The budget month start day is resolved once per request** — it was re-queried five to eight times per render. Memoised on `RequestContext`, which covers RSC renders, route handlers, actions and background jobs alike.
- **Split balances and history are one query each** — `findAllForBalance` ran two `SELECT name FROM users` per allocation row (1,001 queries for 500 allocations) on every Home render; `getSplitHistory` ran a three-table join per split expense. Account listings had the same shape via `getBalance` per account.
- **Every INSERT is one round trip** — `RETURNING id` replaces the follow-up `SELECT lastval()`, which also drops a dependency on session-scoped sequence state.
- **The AI rate limit counts `ai_analysis_runs`** — it was a module-level `Map`, so two replicas gave twice the allowance, a deploy reset every quota to zero, and entries were never evicted. It guards a metered paid API.
- **bcrypt work factor 10 → 12**, in one shared constant. Existing hashes keep verifying; measured at ~210ms.
- **Password SQL moved out of the service and the action** — `getPasswordHash` / `setPasswordHash` on `UserRepository`. `BudgetService` and `SplitService` now import `withTransaction` from `@/lib/db` rather than reaching into `postgres-client`.

### Removed

- **The retired goals model** — goals became categories with a target in `0043`, and the old model's ten `/api/goals/*` routes, five services, `credit-strategy.service`, and the dead `analyzeGoalsAndDebt` AI method were unreachable from the UI. The `goals` and `goal_contributions` **tables stay** (migrations here are additive); nothing reads them. The credit-payoff planning has no replacement — its pure maths survives in `finance/credit.ts`, `goals.ts` and `projections.ts`, test-covered and imported by nothing, so a debt-payoff view can be built on it. See [docs/goals.md](./docs/goals.md).
- **Fifteen never-imported components** (~2,000 LOC), including `quick-add-form.tsx` (558), `goal-controls-section.tsx` (437) and `calendar-client.tsx` (395, shadowed by `calendar-client-custom.tsx`).
- **Tracked build artefacts** — a JVM crash dump, `e2e-run.log` (121KB), `debug.log`, two scratch text files, and the legacy `client/` Vite output. `.gitignore` now covers `*.log`.
- **Dead feature-flag columns are no longer written** — `households.ai_feature_allowed` / `recon_feature_allowed` were superseded by `household_features` in `0030` but three seed scripts kept writing them. The columns stay (additive-only); nothing reads or writes them now.

### Added

- **Playwright E2E suite (headed by default)**: `e2e/` — auth/admin/onboarding plus finance mutations (expenses, income, accounts/transfers, splits/settle, mortgage extra payment, goals, budget/summary, lists, calendar, What I owe). Run `npm run test:e2e`. See [docs/e2e-playwright.md](./docs/e2e-playwright.md).
- **Manual QA plan for `multi-tenant-admin`**: [docs/test-plan-multi-tenant-admin.md](./docs/test-plan-multi-tenant-admin.md) — P0–P2 screen walkthrough + tickable checklist (auth, admin, onboarding, feature gates, tenant isolation, core smoke).
- **Stage 3 — Password management**: `users.must_change_password`, `users.password_changed_at`, `users.setup_wizard_step` (migration `0031_user_password_management_pg.sql`). `PasswordService`, forced change at `/change-password`, Settings > Profile change password, admin reset on `/admin/users`. See [docs/passwords.md](./docs/passwords.md).
- **Stage 3b — Self-registration with approval**: `households.approval_status` (`pending` / `active` / `rejected`, migration `0032_household_approval_pg.sql`). Public `/register`, holding page `/pending-approval`, super-admin approve/reject on `/admin/houses/[id]`. Middleware + layouts enforce gates via `getAuthState`.
- **Stage 2 admin portal rebuild**: `/admin/houses` lists member count, approval status, and entitlement chips; `/admin/houses/[id]` edits catalogue checkboxes and AI tier; `/admin/features` shows household counts and server config; `/admin/users` supports search, household filter, move user, and super-admin (no per-user AI/Recon columns). Admin actions use `requireSuperAdminSession()`, zod validation, `{ success, error }` results, and `revalidatePath`. Legacy `/api/admin/*` route handlers removed. Settings no longer exposes AI/Recon/What I owe toggles — entitlements are household-only via admin.
- **Multi-household tenancy (separate households)**: New `households` table; `users.household_id` (required); `household_id` on tenant-owned tables including **categories** (categories are no longer global). Request context and NextAuth session/JWT carry `householdId`; SQL repositories enforce `household_id` on reads/writes (child tables without their own column — `account_transactions`, `shared_list_items`, `sent_reminders`, `mortgage_rate_periods`, `ai_analysis_run_messages`/`_applications` — isolate via a parent join). Households + users are provisioned from the admin portal (`bcrypt`; `bootstrapHouseholdDefaults` adds a default split group + categories). Migration `drizzle/0027_households_pg.sql` (applied by `db:push` via the migration ledger) backfills existing data. See [docs/multi-household.md](./docs/multi-household.md).
- **Admin portal (foundation)**: Added protected `/admin/*` area for a **global super-admin** to manage houses and users, and to run **read-only allowlisted** operational queries. New schema/migrations include `users.is_super_admin` plus household-level feature policy columns `households.ai_feature_allowed` and `households.recon_feature_allowed` (migration `drizzle/0028_super_admin_and_household_feature_policy_pg.sql`). *(Superseded: admin mutations now use server actions; legacy `/api/admin/*` route handlers removed in Stage 2 rebuild.)*
- **Onboarding (`/welcome`)**: Full-page setup (accounts, payday, income, categories, budget allocation), resumable via `users.setup_wizard_step`, dashboard progress banner. Replaces modal wizard. See [docs/onboarding.md](./docs/onboarding.md).
- **Tenant isolation integration test**: `src/__tests__/integration/tenant-isolation.integration.test.ts` asserts category reads are household-scoped and fail closed without context.
- **Unit tests (Stage 6)**: `catalogue.test.ts`, `request-context.test.ts`, `password.service.test.ts`.
- **Setup wizard (legacy modal)**: Superseded by `/welcome`; see [docs/setup-wizard.md](./docs/setup-wizard.md).
- **Household feature policy is enforced**: `getAiFeatureAllowed` / `getReconFeatureAllowed` now resolve `households.*_feature_allowed` **AND** `users.*_feature_allowed`, so the admin `/admin/features` and `/admin/houses` toggles actually gate AI/Recon (previously the household columns were written but never read). Seeds set both household and user flags for dev users.
- **Background jobs are tenant-aware**: the in-process `NotificationScheduler` and `GET /api/cron/daily-calendar-notification` iterate `households` and bind `setRequestContext({ householdId })` per household. Before this they called household-scoped repositories with no context and silently sent **no** daily summaries or per-event reminders. New `HouseholdRepository.listAllHouseholdIds()` (system use).
- **Multiple calendar reminders**: Events can have up to 10 reminders (`calendar_event_reminders`: offset + optional send time). Day/week offsets fire at a chosen clock time; sub-day offsets still need an event start time. Legacy `calendar_events.reminder_minutes` is backfilled once and no longer written. Migration `drizzle/0027_calendar_event_reminders_pg.sql`. See [docs/calendar.md](./docs/calendar.md).
- **What I owe (`/what-i-owe`)**: Printable statement of what you owe the other person (default), or what they owe you (`?view=owed`). Split **balance** is net (their share of your payments minus your share of theirs) since the day after the last **full** settlement, plus this budget month’s mortgage share. Gated by `users.owed_to_me_enabled`. `/owed-to-me` redirects here. See [docs/mortgage.md](./docs/mortgage.md).

- **Hardening: unit test gate in Docker build** — `npm run test:unit` runs before `next build` in the production Dockerfile (Coolify deploy fails if tests fail). Vitest split into unit (`vitest.config.ts`) and integration (`vitest.integration.config.ts`). New edge-case tests for splits, credit, and currency; high-volume **transaction drift** tests in `src/tests/transaction-drift.test.ts` (360-month mortgage chains with per-month interest recalculation from reduced balance, 500 split/settlement cycles, 10k ledger postings). Mortgage payment principal/interest allocation extracted to `allocateMonthPrincipalInterest()` in `finance/mortgage.ts`. **Integration:** `src/__tests__/integration/mortgage-interest-recalc.integration.test.ts` exercises `MortgageService` + Postgres for 48–100 sequential payments and same-month splits.
- **Migration ledger** — `schema_migrations` table; `db:push` applies numbered `drizzle/*_pg.sql` files in order and seeds the ledger on upgrade so existing databases are not re-migrated. See [docs/database.md](./docs/database.md).
- **Variable mortgage rates** — `mortgage_rate_periods` table; schedule and upcoming minimum payment recalculate when the effective rate changes mid-loan. UI on `/mortgage` under **Interest rate changes**. See [docs/mortgage.md](./docs/mortgage.md).
- **Settlement edit/delete** — Payers can edit or delete settlements from `/splits`; updates sync expense, income, and `split_settlements` atomically. Settlement-linked expenses/income cannot be edited elsewhere.
- **Income edit/delete** — Edit and delete actions on `/income` (settlement-linked income remains managed from Splits).
- **UI primitives** — `PageHeader`, `EmptyState`, `ConfirmDialog`, `SelectField`; [docs/design-system.md](./docs/design-system.md).
- **Push docs** — [docs/push-notifications.md](./docs/push-notifications.md) (Android TTL, urgency, `pushsubscriptionchange` repair).

### Changed

- **One mortgage solver, any number of people** — `buildParams` sorted the user configs, took the first two and discarded the rest, so a third person on the bond did not exist to the schedule. `MortgageParams.people[]` replaces `userA`/`userB` end to end; rows carry `paymentByUserId` and `equityPctByUserId`. The two-person arithmetic is unchanged — verified byte-identical across 722 schedule rows in three scenarios before and after. A one-person bond is now simply their own schedule instead of an error.
- **The recon parser console is admin-only** — Graph ids, batch offsets and parse-failure reasons sit behind a super-admin check. Everyone else gets a connection bar: connected state, last checked, and one "Check for new transactions" button.
- **Settings has a Household section** — Rename the house and see who is in it, which was previously only visible during onboarding. The budget month start day moves here from Preferences and states that it is shared: it has been household-level since migration 0042.
- **Reports** — Legend and a "the faded month is still running" label under the in/out bars (`title` tooltips do not exist on touch). Categories cap at twelve rows with an "Everything else" remainder row.
- **Onboarding assigns through the budget screen's own row** — `onboarding-budget-step` was the last consumer of `budget-category-card.tsx`, so the first budget anyone ever set used an interaction that existed nowhere else in the app. It now uses `BudgetCategoryRow` plus the amount keypad from `budget-category-sheet`; the old card is deleted.
- **`solveShares` renamed to `solveMortgageShares`** in `finance/mortgage-plan.ts` — it collided with the unrelated participants solver of the same name.

- **Hygiene (validation)**: Removed orphaned modal setup-wizard files (kept `setup-wizard-accounts-step.tsx` for `/welcome`), dead settings toggle components, legacy `/api/admin/*` routes, and `recon-enabled.ts`.
- **Seed fix**: Corrected split expense INSERT column count in `seed/finance.ts` (was failing mid-`db:seed`). Grouped into Profile, Preferences, Household data, and Data & export. List items load on first expand via `loadSettingsListItemsAction` instead of eager N+1 on page load.
- **Dashboard tiles (Stage 5)**: Removed dead toggles (`accounts`, `goalsSummary`, `creditSummary`, `goalAlerts`, `populateMonth`) that had no wired tiles; storage key bumped to `v2`.
- **Recon (Stage 5)**: Extracted Outlook connect/disconnect and mailbox sync controls into `ReconGraphPanel`.
- **Dashboard list tasks**: `countOpenItemsByListIds` replaces per-list queries on Home.
- **Onboarding (Stage 4)**: Modal `SetupWizardHost` removed; `not_started` users redirect to `/welcome`. `EmptyState` optional `title`/`action`; `BudgetCategoryCard` plain-language cost hints; `bootstrapHouseholdDefaults` null category default amounts.
- **DB reset and user seeding flow**: `db:reset` now performs only **reset + schema push** and does not insert seed data. Added `db:seed:users` for a **users-only**, env-driven provisioning path that creates or updates the two login users without loading demo data, and `db:seed:minimal` as an explicit alias for the existing minimal categories/split-group seed. README and DEPLOY now document the safer Coolify/server flow: `db:push` + `db:seed:users`.
- **Production error debugging (Server Components)**: The in-app error boundary now renders the error **digest** and can optionally show full error details when `NEXT_PUBLIC_DEBUG_ERRORS=true` is set for a temporary debug deployment.
- **App color scheme refresh (cool + tinted dark)**: Updated global design tokens in `src/app/globals.css` to match the new reference palette: cool light surfaces (`#F4F6FA`, `#FAFBFD`, `#DDE3EE`), blue brand accents (`#2563EB` light, `#5B8DEF` dark), and a tinted navy dark mode (`#0F1117` background, `#161B27` surfaces) instead of pure black.
- **Seed data (`db:seed`, `seed-categories`)**: Refactored into `src/lib/db/seed/*` modules. Full seed (`db:seed`) wipes app data then loads **one** demo household — **Jordaan household** — with Matt (super-admin) and Sydney, all five `household_features` enabled, `ai_tier` free, `approval_status` active, realistic ZAR-cent amounts (Matt R42,500 / Sydney R38,000 salary), shared splits, calendar, lists, notes, recon queue (no Graph token), AI analysis sample, shared mortgage with two user configs, goals, and recurring rows. `db:seed:users` and `db:seed:minimal` provision the same single household.
- **Self-registration restored**: public `/register` creates a pending household (`RegistrationService`); login links to register; admin provisioning still available on `/admin/users` with optional auto-generated temp passwords (`must_change_password`).
- **What I owe** — Nav and route renamed from **Owed to me** / `/owed-to-me` to **What I owe** / `/what-i-owe`. Default view is what you owe; `?view=owed` is the other direction. Old URL redirects.
- **Split math** — Equal splits use tested `splitExpense()` helper (odd-cent remainder). Per-person balances are netted before totals. Over-settlement on Splits page is rejected (not silently capped).
- **BIGINT coercion** — Shared `coerceBigInt` for account/transfer/goal repositories (node-pg string BIGINTs).
- **Desktop layout** — Sidebar is a left-hand sticky column (`DesktopSidebar`, collapsible) instead of a right overlay with `md:pr-[20%]` content inset. Mobile still uses the bottom bar only. Recon tables use `min-w-0` so they scroll inside the content column.
- **Navigation** — Desktop sidebar label **Dashboard** renamed to **Home**; PWA `themeColor` aligned to app primary blue.
- **Android push** — Service worker always shows a notification; default TTL raised to 3600s with `urgency: high`; `pushsubscriptionchange` triggers repair.

### Fixed

- **Corrected figures on upgrade (read this one)** — Two changes move numbers you have already seen. Some categories' **assigned** and **carried-over** figures are corrected on upgrade, for allocations a transfer bug had stored as negative (migration `0045_repair_negative_allocations_pg.sql`; the money moves back into carry-in, so the envelope total is unchanged). And months that were never opened now show **carry-in that was previously missing**, so `available` can jump the first time the app loads — that is the skipped-month fix landing, and the month-open card says so.
- **Recon accepts explicit participant shares** — `acceptAdd` took `split` as a boolean, and `true` meant everyone in the house, evenly: the last surviving instance of the behaviour Phase 4 retired everywhere else, because recon was never part of Phase 3. It now takes solved shares, and rule-driven accepts use the rule's own participants instead of the whole household.
- **Recon rows a rule cannot place are a decision list** — `matchRules` returned `unmatched` and the page threw it away, leaving a parser table as the only way to act on them. Each row now opens the Add sheet, with the same category pills, participant picker and consequence panel as every other spend.
- **Mortgage figures are attributed to the right person** — The mortgage page mapped over the whole household positionally (`i === 0 ? A : B`), so a third member saw the second person's payment, equity and share of this month's interest as their own; `what-i-owe` re-sorted the user configs to guess who was who, and anyone who was neither fell through to the first person's payment. Both read by user id now, and someone not on the bond gets no mortgage line rather than a wrong one.
- **Budget month is resolved from the household everywhere** — Migration 0042 moved `budget_month_start_day` to `households`, but nine call sites still read `users.budget_month_start_day`: an expense was filed into a month framed by the user's day while Budget and Home framed it by the household's, so a category total stopped matching the rows behind it. `budgetMonthStartDayForUser()` is now the single resolver and every reader goes through it, including the labelling on Home, the shell, What I owe, the AI report, and Settings — which showed the reader's own stale column while the save action wrote the household's.
- **Transfers no longer drive an assignment negative** — `transfer()` validated against `available` (which includes carry-in) then wrote `assigned - amount`, so a category with nothing assigned and R500 carried in permitted a R300 transfer and stored `assigned = -300`. `totalAssigned` fell by 300 and `unassigned` rose by the same 300: money appearing from nothing. The debit now comes off this month's assignment first and carry-in second, and the three writes run in one transaction. **Existing data:** rows already written negative are not repaired by the fix — run `node scripts/repair-negative-allocations.mjs` (dry run; `--apply` to write) to zero them and move the difference back into `carried_in_minor`. The envelope total is unchanged by the repair.
- **A skipped month no longer breaks the carry chain** — `openMonth(M)` reads M−1's availables, and M−1's carry-in is zero if M−1 was never opened, so anyone who did not open the app for a month silently lost the leftover from two months back. `openMonthBacklog()` now opens every unopened month oldest-first, and the month-open card names the months it is opening alongside this one. **Existing data:** the first load after this lands writes carry-in for months that have been sitting unopened, so `available` figures can jump — that is the correction, and the card says so.
- **Shared accounts actually work** — `AccountService.createAccount`/`updateAccount` declared `isShared` and never passed it to the repository, so every account was written private no matter what the switch in Settings said, and the `is_shared` branch in the expense query had never fired. With the flag persisted, `findAllVisibleToUser` / `listAccountsVisibleToUser` also make a shared account visible where a spend is filed (it was previously visible as rows but not as an account, so a partner could not select it). Renaming, sharing and deleting stay owner-scoped, and the balance check stays with the owner — one real bank balance and two people accepting two gaps would write two adjustment rows for one truth.
- **Month-open card stated the wrong figure** — "{new month} starts with {x} already assigned" rendered the *previous* month's assignment total, correct only while nothing had changed. It now reads the new month's own overview, and names the carried overspend it is about to deduct.
- **One add surface** — `QuickAddForm`, the pre-redesign two-person dialog, was still the entry point on Home and the transactions page. It has no participant picker, so in a 3+ household `equal` silently meant everyone and `exact` returned an error the dialog could not resolve. Both now open the Add sheet.
- **Integration tests were silently skipping** — `npm run test:integration` reported all 69 tests as skipped: the config loaded `.env.local` in Vite's process, not in the worker where `HAS_DB` is evaluated. Loaded in a setup file now. The reconcile and rollover suites also gained guardrails for the four bugs above.

- **What I owe split total** — Accordion and **Total** used the sum of one direction’s split allocations. They now use the net still owed (`their share of what you paid` minus `your share of what they paid`) since the last settlement, matching Splits-page netting for that period.
- **Login Sign in button** — Shared `Button` now uses `cursor-pointer` (and `disabled:cursor-not-allowed`) so the login submit control is clearly clickable.
- **Calendar reminder save** — Updating an event keeps matching reminder rows (same offset + send time) instead of delete-all/insert, so `sent_reminders` is not cascaded away and the same occurrence is not pushed again.
- **Calendar reminder offsets** — Restored **5 minutes** and **15 minutes** from the previous single-reminder picker. Day-offset reminders with a null send time keep the old “event start minus offset” behaviour.
- **`db:reset` guard** — Requires `ALLOW_DB_RESET=1` before `DROP SCHEMA public CASCADE`.
- **Migration numbering** — `0019_ai_analysis_runs_output_json` renumbered to `0024_…`; `shared_lists` visibility columns moved to `0025_shared_lists_visibility_owner_pg.sql`. Multi-household migrations renumbered to `0027`–`0029` on merge to sit after master's `0022`–`0026`.
- **Mortgage config** — `target_equity_user_a_pct` null preserved on read (no forced `0.5`).
- **Split settlement repository** — `splitExpenseGroupId` included on reads; `findByIncomeId` / `update` added.
- **Tenant scoping on merged-in tables** — `mortgage_rate_periods` reads/writes now join `mortgage_configs` and check `household_id`; `ai_analysis_run_messages` / `ai_analysis_run_applications` reads join `ai_analysis_runs` on `household_id`. `budget-ai-report` / `push` / `income` / `mortgage` / `split` entry points that master added with a bare `setRequestContext({userId})` now use `setRequestContextFromSession` so `householdId` is bound.

- **AI budget report: apply suggestions and feedback chat**: On `/budget-ai-report`, select **allocation changes** or **recommended moves** and **Apply selected** (confirm dialog; writes to the report month’s budget in one transaction). Each apply is audited in `ai_analysis_run_applications`. **Ask about this report** adds a persisted plain-text thread in `ai_analysis_run_messages` (user message saved before the LLM call). New reports use prompt version **6** with `allocation_changes[]`. Migrations `0022_ai_analysis_run_messages_pg.sql`, `0023_ai_analysis_run_applications_pg.sql`. See [docs/ai-budget-analysis.md](./docs/ai-budget-analysis.md).

- **Transactions page search**: On `/expenses` (UI title **Transactions**), a **Search** field filters the expense list by note, category, person, date, or amount text.
- **Recon posting kind**: For **needs add** pending rows, choose **Expense** or **Income** before **Process marked** (or single-row accept-add). **Expense** creates an expense (category required; optional split). **Income** creates an income entry (type **Salary** or **Other income**; no category). Duplicates remain expense-only.
- **Shared list item reorder (persisted)**: On the list detail page (`/lists/[id]`) and under **Settings** > **Lists** > **List items**, checklist rows can be **reordered by dragging the grip** (mouse or touch: brief hold on the grip, then drag). Order is stored in `shared_list_items.sort_order`, separately for **open** vs **completed** items (completed stay below open). Server action: `reorderListItems`.

- **Shared list items and notes**: `NOTE_LINKED_TYPE_SHARED_LIST_ITEM` links polymorphic `notes` to `shared_list_items` (optional; no column on items). `INoteRepository` adds `deleteAllForLinkedTarget` / `deleteAllForLinkedTargets`; list and list-item repositories remove attached notes when deleting lists, items, or completed items.
- **Clickable URLs in list notes**: `http(s)` and `www.` URLs in the note subtitle and expanded preview (`LinkifiedText`) open in a new tab; link clicks use `stopPropagation` so the row accordion does not toggle.
- **Polymorphic notes (DB + repository)**: New `notes` table (`drizzle/0021_notes_pg.sql`, wired in `db:push`) with `owner_user_id`, `linked_type`, `linked_id`, `body`, timestamps; `INoteRepository` / `NoteRepository` and `getNoteRepository()` for CRUD scoped per user. Target links are app-defined string keys plus row id (no per-entity note tables).

- **README**: Documented the full Postgres schema as a **Database ERD** (Mermaid), aligned with `drizzle/*_pg.sql`, including caveats for non-FK recurring columns and polymorphic `account_transactions` references. Updated for **`households`** / **`household_id`** (migration `0022`) and multi-household onboarding.

- **AI spending analysis: extra free-text context**: Dashboard, Summary, and the Budget AI report page now include an optional **Extra AI context** box. Any text entered is appended to the AI prompt as supporting budget context, without replacing the structured JSON payload. Stored runs now use `prompt_version` **5**.
- **Per-user feature access (AI and Recon)**: Added `users.ai_feature_allowed` and `users.recon_feature_allowed` (migration `0020_users_feature_access_pg.sql`, wired in `db:push`). Both must be true **and** the existing Settings toggles must be on for the corresponding feature. Migration grants both flags only to **`users.id = 1`** by default (edit the migration or use SQL / a future admin UI for other users). See [docs/feature-access.md](./docs/feature-access.md).

- **AI toggle (off by default)**: AI features are now **disabled by default** per user (`users.ai_enabled`, migration `0019_users_ai_enabled_pg.sql`). Enable **AI analysis** under **Settings** before AI buttons and report generation appear.
- **OpenAI paid + Gemini free fallback**: Paid AI can now use **OpenAI** (`OPENAI_API_KEY`, optional `OPENAI_MODEL`). If OpenAI runs out of credit / returns an insufficient quota error, the app **automatically falls back** to the existing **Gemini free** configuration.
- **AI provider label on reports**: The **Budget AI report** page now shows the **AI provider used** at the top of the report (recorded in the run’s stored prompt text).
- **AI analysis input export**: After running **Analyze spending** (Dashboard and Summary), you can now open the **exact AI input prompt/data** in a **new browser tab** and copy it to refine prompts and feedback quality.
- **AI analysis history persistence**: Each successful AI analysis now writes to `ai_analysis_runs` with `user_id`, `analysis_type`, `month`, structured `input_json` plus `prompt_template_id` + `prompt_version`, `output_text`, and `created_at` timestamp (migrations `0017_ai_analysis_runs_pg.sql`, `0018_ai_analysis_runs_structured_input_pg.sql`).
- **AI tier toggle (Free vs Paid)**: AI analysis now supports separate **Free** and **Paid** Gemini configurations via env vars (`GEMINI_FREE_API_KEY` / `GEMINI_PAID_API_KEY` + optional `*_MODEL`). Each user can choose which tier to use under **Settings** > **AI analysis**.
- **Expenses page category filter**: The **Expenses** page now includes a **Category** dropdown so you can filter the list to a single category (or view **All**).
- **Recon split-purchase total toast**: After **Process marked**, a toast shows the **total value** of newly added purchases that were marked **Split 50/50**.

### Fixed

- **Dashboard income section regression**: Restored the **Income this month** card on the dashboard, including the inline income list and quick-add form. The dashboard quick-add once again supports both **Salary** and **Other income** (`ad_hoc`) instead of forcing salary-only entries.

- **Auth/session household context after tenancy migration**: NextAuth now normalizes `householdId` before storing it in JWT/session state, so invalid values like `"null"` no longer poison tenant-scoped requests and crash the dashboard. The authenticated app layout also repairs a missing/invalid session `householdId` from the database before binding request context, and `UserRepository.getHouseholdId()` now throws a direct migration error if a user row still has `household_id = NULL`.

- **`db:push` household migration idempotency**: `drizzle/0027_households_pg.sql` drops the legacy `calendar_categories_name_key` as a **constraint** instead of trying to drop its backing index, and the additive statements use `IF NOT EXISTS` where safe so the ledger-wrapped migration can resume after a failure point. Legacy installs default existing users into a single **`Default household`** instead of creating one household per user, and singleton upgrades no longer clone then delete categories, split groups, calendar categories, or mortgage configs.

- **Account APIs and stale tenant session context**: Account routes now bind request context from the authenticated session before using tenant-scoped repositories, preventing `/api/accounts` and related account endpoints from failing with missing `householdId`. Existing JWT sessions also backfill `householdId` from the database when it is absent, reducing post-migration sign-out/sign-in breakage for server-rendered pages and APIs.

- **Coolify parallel deploy port collision**: `docker-compose.yml` no longer publishes `3000:3000` for the production `app` service. The app is now internal-only (`expose: 3000`) so multiple stacks/domains can run on one host behind a reverse proxy without `port is already allocated` failures.

- **Push notifications (Android PWA / Pixel)**: `PushSubscriptionRepair` in the app shell re-subscribes after service worker updates (`PUSH_SW_ACTIVATED` / `controllerchange`), resume, bfcache restore, and going online—with a short delay on Android installed PWAs so the active worker is ready. `waitForPushServiceWorkerRegistration` avoids reading `pushManager` before the SW is active. Settings shows an Android PWA hint when permission is granted but no browser subscription. Logs include `androidPwa` / `standalone` context (`[PushClient]`).
- **List item notes not showing (Postgres)**: `node-pg` returns `BIGINT` columns as strings; note rows were grouped in a `Map` with string keys while lookups used numeric item ids, so subtitles stayed empty. Numeric ids are coerced in `NoteRepository` `toNote()`.

- **`db:push` vs `ai_analysis_runs.output_json`**: `npm run db:push` now applies `drizzle/0019_ai_analysis_runs_output_json_pg.sql` when the `output_json` column is missing. Previously only migrations through `0018` were wired, so existing databases could hit **column "output_json" does not exist** on the Budget AI report page even after a successful push.

- **Recon Process marked summary**: The dialog no longer shows a single combined total of ignored plus accepted bank amounts. It now shows **Total accepted** (duplicate + new-add bank-line sums) and **Total ignored** separately.
- **Recon ignore persistence**: Ignored recon items no longer reappear in **Pending items** after a mailbox re-sync (sync upsert preserves `ignored` / `accepted_*` statuses).

### Changed

- **Dashboard “Recent expenses” tile** is now **Recent transactions**: shows the newest **income and expenses** for the budget month (up to 8 rows), with **In** / **Out** subtotals for that slice. Settings tile key is `transactions` (existing `recentExpenses` values in local storage migrate automatically). Nav label and PWA shortcut for `/expenses` read **Transactions**.
- **App color scheme (light + dark)**: Refreshed global design tokens in `src/app/globals.css` — cool light surfaces, blue brand accents, and a tinted navy dark mode instead of pure black — for clearer hierarchy and consistency with the design reference.

- **List item notes (mobile / layout)**: Collapsed note line uses a single-line clamp so the row does not grow tall; expanding shows a scroll-limited read-only preview first, and the textarea appears only after tapping the preview (**Cancel** discards edits and closes the editor).

- **README**: Reorganised **Features** into grouped sections (money, budget, accounts, splits, goals, household, dashboard/nav, mortgage, automation/export, summary/optional AI & Recon) with shorter “what it does” bullets; deep detail remains in feature docs.
- **README**: Added a full **Environment variables** section (all documented `process.env` keys: core, push, cron, AI, Recon, seed, runtime) and fixed doc structure (Recon guide and DB migrations are top-level sections; removed duplicate Recon env table).

- **Feature-access migration `0020`**: After adding `ai_feature_allowed` / `recon_feature_allowed`, only **`users.id = 1`** is updated to allowed; other user rows stay `false` until granted (edit migration, SQL, or future admin UI).
- **AI UI when access is denied**: If `users.ai_feature_allowed` is false, **Settings** omits the AI section and **Budget AI report** is hidden from the sidebar and hamburger menu.

- **AI monthly budget analysis (Gemini)**: Spending analysis now sends a **YNAB-style JSON payload** (amounts in **cents**, `currency: "ZAR"`, category roll-up with `prev_month_spent_cents`, plus a **transactions** list in cents for recategorisation hints). The model uses **system + user** prompts, **`responseMimeType: application/json`**, and must return a fixed JSON report schema; the app **parses** the response and shows a readable report on **`/budget-ai-report`** (saved in Postgres; prompt template version for `expenses_monthly` is **3**).
- **AI budget reports persistence**: Parsed AI report JSON is now stored in `ai_analysis_runs.output_json` (migration `0019_ai_analysis_runs_output_json_pg.sql`). The **Budget AI report** page loads reports from the database (latest shown by default) and includes a dropdown to switch between saved runs (month + generated timestamp).
- **Recon amount**: The **Amount** column on the pending list is an editable ZAR field (defaults from the parsed bank amount). **Accept and add** and **Process marked** send `amount` in minor units (`POST /api/recon/items/[id]/accept-add` body `amount?`). Invalid or non-positive values are rejected on single accept (toast) or skipped in bulk (summary + toast).

- **Recon expense note**: Pending list has an **Expense note** field per row (default `Recon` / `Recon: {vendor}`). It is sent on **Accept and add** and **Process marked** (`POST /api/recon/items/[id]/accept-add` body `note?`). Clearing the field stores a blank note on the new expense.

- **Recon Process marked**: Rows marked **Ignore** or **Accept** are shaded. After a successful run, a **summary** dialog shows the **transaction date range**, **how many rows** were processed, **accepted** vs **ignored** counts (with new vs duplicate breakdown), **totals by category** for newly added expenses, subtotals for duplicates resolved and ignored, and **separate totals** for accepted vs ignored bank amounts. Accept-marked rows without a category are skipped and called out in the summary and a toast. Accept-marked rows with an invalid amount are skipped similarly.

- **Recon possible duplicates**: Pending rows with status **Possible duplicate** show the matching expense(s) from your ledger (**category**, **amount**, **note**, **date**) on a sub-row under the bank notification. `GET /api/recon/items` includes `matchedExpenses` (from `ExpenseRepository.findByIdsForUser`).

- **Docker (Coolify / VPS builds)**: `npm ci` uses `--no-audit` and `--no-fund` to trim install overhead. After `npm ci`, the builder clears the npm cache; after `npm run build`, it runs `npm prune --omit=dev` and clears the cache again before copying `node_modules` into the runtime stage. **ENOSPC during `npm ci`** means the build server disk is full—DEPLOY.md now explains minimum expectations, pruning Docker, and building the image in CI then pulling on Coolify.

- **Recon pending list**: The **Mark** column uses a radio group (**None** / **Ignore** / **Accept**) instead of a dropdown. **None** skips the row for **Process marked**.

### Fixed

- **Splits / Recon (Postgres)**: `split_groups.is_default` is a **boolean** column; `SplitGroupRepository.findDefault()` used `is_default = 1`, which caused **`operator does not exist: boolean = integer`** when **Accept and add** with **Split 50/50** resolved the default split group. Queries and writes now use boolean-typed values (`IS TRUE`, `true`/`false`).

- **Recon parsers**: FNB inContact `8Apr 15:52`-style dates match more reliably (DDMon + optional time, fallback DDMon). Rand amounts accept **`-R55.00`** (absolute cents). ABSA NotifyMe **settlement / Amount** lines (`Amount : -R…`) and **Transaction:** vendor fallback when **Merchant** is absent.
- **Recon parsers (dates)**: `parseDateToYyyyMmDd` evaluates **every** `DDMon` (+ optional time) match in the text and uses the first with a real month abbreviation and day 1–31. This avoids false first matches on FNB copy such as **`.00 paid`** / **`.00 reserved`** (which previously hid the real `8Apr` / `6Apr` and yielded **`date_not_found`**).

### Added

- **Dashboard recent expenses**: A **View more** link next to the section total opens the **Expenses** page for the same budget month (`/expenses?month=…`).

- **Calendar (mobile)**: On viewports **767px and below**, swipe horizontally on the **month grid** to go to the previous or next month (swipe left → next month, swipe right → previous). Chevron buttons unchanged. Implemented via `useMonthGridSwipeNavigation` in `calendar-client-custom.tsx`.

- **Recon feature toggle (Settings)**: **Bank email reconciliation (Recon)** must be turned on under **Settings** (`users.recon_enabled`, migration `0015_users_recon_enabled_pg.sql`). When off, **Recon** is hidden from the nav, `/recon` explains how to enable, Outlook connect/callback redirect to Settings, and mutating Recon APIs return **403**. Graph **disconnect** remains available without the toggle so stored tokens can be cleared if needed.

- **Recon (`/recon`)**: Bank email reconciliation via **Microsoft Graph** (OAuth). Connect Outlook, sync recent messages, parse two configurable bank email templates (`type_a` / `type_b`), flag **possible duplicates** when an expense exists on the same calendar day with the same amount, suggest categories from **vendor_category_mappings**, and **manually** accept as duplicate, accept and add (expense via `ExpenseService`), or ignore. New tables: `recon_graph_connections`, `recon_import_items`, `vendor_category_mappings` (migration `0013_recon_pg.sql`). APIs under `/api/recon/*`. Nav: **Recon** in desktop/hamburger. See [docs/recon.md](./docs/recon.md) and README (Graph setup).
- **Recon approval split**: When approving a recon item you can now tick **Split 50/50** so **Accept and add** creates a split expense (equal split) using the existing Splits feature.
- **Recon UX**: Recon rows now show a **Description** (subject/body preview), a **View matches** action for duplicates, and Sync controls (**Sync from** date + **Max emails to scan** + **Fetch next N** using Graph `$skip`) with a full-screen loading overlay during sync. The fetched-mail preview modal includes parse-failure context and **Copy debug text** (subject, from, received, body, reasons) for support.

### Changed

- **Recon pending bulk actions**: Each pending row has **None** / **Ignore** / **Accept** radios in **Mark**. **Process marked** applies ignores and accepts in bulk; **accept** on needs-add rows without a category is skipped with a toast so you can categorize and retry. **Clear marks** resets radios to **None**. The **View matches** modal was removed; possible duplicates instead show matching expense **category, amount, note, and date** on a sub-row (see **Recon possible duplicates** above).

- **Recon fetched emails**: After sync, the **Fetched emails** table can filter to **bank sender addresses only** (same `from` substrings as type A & B in `parse-type-a.ts` / `parse-type-b.ts`, exported as `RECON_TYPE_*_FROM_SUBSTRINGS`) and by **outcome** (All / Imported / Parse failed / Not bank). Counts and pagination use the filtered rows.

- **Recon pending items**: The **Description** column opens the same **Fetched mail detail** modal as the sync debug table (full from, subject, received, body via Graph). The modal shows a **Description** block at the top with the same list line as the table; **Copy debug text** includes that line when present.

- **Desktop layout split**: On desktop, the main content area now uses **80%** width and the side navigation uses **20%** width (mobile layout unchanged).
- **Dashboard quick add (categories)**: The **Quick add expense** tile uses the same **`CategoryPicker`** as the `/add` expense flow: **Most used** (from usage stats), **Show more** for **Variable** / **Fixed** groups. Pill labels show **category names only** (no budget amounts on the tile); overspent styling and the below-the-picker warning still use budget data when available.

### Fixed

- **Recon Graph OAuth (production)**: Added PKCE to the Microsoft Graph authorization-code flow and made the callback redirect prefer `NEXTAUTH_URL` over the request origin to avoid invalid redirects like `0.0.0.0` behind proxies.

- **Budget summary (YNAB-style Option 2)**: Budget overview now uses `toBeAllocated = (totalIncome - totalAllocated) + rolloverAdjustment`, where `rolloverAdjustment` is the negative of prior-month cash overspending (combined-safe: category negatives first, top-level gap fallback). The summary and banner now clearly show **to allocate**, **fully allocated**, or **over allocated** states, including negative values.
- **Dashboard greeting**: Home greeting and the date line use **UTC+2** (`Africa/Johannesburg`), not the device timezone: **Good morning**, **Good afternoon**, or **Good evening** by that clock.
- **Split exact-amount UX**: Exact split inputs (dashboard quick add, add flow modal, edit dialog) now show a live helper line for **remaining to allocate**, **fully allocated**, or **over allocated** so users can balance shares before saving.
- **Push settings lifecycle (Android/PWA reopen)**: Push settings now re-check permission/subscription on visibility/focus/pageshow and re-sync existing subscriptions to the server, reducing cases where users had to disable/re-enable notifications after reopening the app.

- **Add hub / quick add navigation**: After saving from `/add` or the floating quick-add menu, **expense** navigates to **Dashboard**, **list item** to **`/lists/[id]`** for the list you chose, and **calendar event** to **`/calendar`**. `AddListItemDialog`’s `onSuccess` now receives `{ listId }`.

- **Optimistic UI + toasts for all saves**: UI updates immediately for create/update/delete operations, then shows a success toast once the database write completes. On failure, a failure toast is shown and the UI rolls back the optimistic change.

- **Add expense quick flow (`/add` and `QuickAddForm`)**: The **Choose category** step shows the **amount** you are logging (read-only summary). The Add hub can pass a **quick line** (e.g. `89.50 lunch`) so amount and note pre-fill when you continue. Applies anywhere `QuickAddForm` is used (same inner step).

- **Dashboard quick add (split)**: Checking **Split with partner** now expands the same options as elsewhere: **split group** (when you have groups), **I paid, split equally**, **I am owed the full amount**, or **Split by exact amount** with my / other share fields.

### Fixed

- **Recurring month population with budget-month ranges**: When a user uses a custom budget-month start day (for example the 25th), recurring income and expenses now populate into the correct date inside that budget month window. Items with day-of-month before the budget start day are now created in the following calendar month so they appear in the intended upcoming budget period.

- **Dashboard quick add vs Recent expenses**: Quick add now uses the same **primary account** and **budget-month date** as the server uses for the **Recent expenses** list (primary from `AccountService`, date clamped into the visible budget month when you are not viewing the current period). Previously, the client could save before `/api/accounts` finished (no `account_id`) while Recent expenses filtered by primary account, so new rows appeared on **Expenses** but not under Quick add; month mismatch when `?month=` differed from calendar today had the same symptom.

- **Dev server without DATABASE_URL**: The Node instrumentation hook no longer throws at startup when `DATABASE_URL` is unset; it logs a warning and skips DB init, the persist loop, and the in-process notification scheduler. The app still requires Postgres for real use—configure `DATABASE_URL` before hitting DB-backed routes.

### Changed

- **Dashboard recent expenses**: The home **Recent expenses** list uses the user’s **primary account** (Settings > Accounts). If none is set but multiple accounts exist, the app picks the same default as before (oldest bank, else oldest account). **Only account**: that account is always primary automatically. The `account` query parameter on `/dashboard` does not affect this list. If the user has no accounts yet, behavior is unchanged (all expenses for the month).

- **Mobile hamburger menu**: Uses the same links as the desktop sidebar (`fullNavItems`): Calendar, Add, Lists, Summary, and the rest of the finance pages, not the shorter subset used before.
- **Settings > Lists**: **List items** subsection lets you pick any list and add checklist rows, adjust quantity, mark complete, delete items, or delete all completed—same behavior as `/lists/[id]` without leaving Settings.

### Fixed

- **Goals projection typecheck**: Credit horizon `useEffect` in `goal-projection-section` used `[detail.goal.id]` in the dependency array while `detail` can be null; dependency is now `detail?.goal.id` so `next build` type-check passes.

- **Expenses page account filter**: Choosing an account in the **Account** dropdown now correctly limits the expense list to rows linked to that account. Postgres `BIGINT` `account_id` values were returned as strings from the driver, so strict comparison with the numeric selection failed; expense rows now normalize `accountId` when mapping from the database.
- **Expense/income `accountId` (Zod)**: Create/update validators coerce numeric strings for `accountId` so server actions and APIs accept JSON shapes where BIGINT ids arrive as strings (fixes `/add` and similar flows). Account repository rows normalize `id` and `credit_limit` from Postgres.

### Changed

- **`GET /api/accounts` order**: Returns the **primary** account first, then other accounts sorted by name (Settings list matches this order).
- **Quick add (expense and income)**: With at least one account, there is no **None** option; default selection is the primary account. Expense quick add waits for the accounts request before enabling **Add** so the default applies.

### Added

- **Primary account**: `users.primary_account_id` (nullable FK to `accounts`, `ON DELETE SET NULL`). **Settings > Accounts** shows a **Primary** badge, **Set as primary** when you have more than one account, and a note when you have only one (it is always primary). `GET /api/accounts` returns `primaryAccountId`; `PUT /api/accounts/primary` with `{ "accountId": number }` sets it. Coherence is enforced in `AccountService` (single account always primary; invalid primary after deletes is repaired). Postgres migration `0012_primary_account_pg.sql`.

- **Goals expanded page**: `/goals` is a single focused goal view with five sections (Overview, Progress and monthly tracking, Activity from the ledger, live Projection, Controls). Activity rows require a real `account_transaction_id`; projections are computed only via API and not stored. Credit goals compare Avalanche, Snowball, and Target date payments live (`POST /api/goals/[id]/projection-scenario`); full detail and paginated activity use `GET /api/goals/[id]/detail`. See [docs/goals.md](./docs/goals.md).
- **Credit projection months slider**: On the Goals projection card, a **max payoff months** slider (1–120) shows the minimum payment for that horizon, total interest, comparison to your plan payment, and tightening by one month (`buildHorizonSliderScenario` + `horizonMonths` on `POST /api/goals/[id]/projection-scenario`).

- **Export transactions (Settings)**: **Export transactions** on the Settings page downloads a CSV of all **income** and **expense** rows for the signed-in user via `GET /api/export/transactions`. Columns include kind, dates, budget month, amounts (minor units plus a decimal column), category or income type, notes, optional account and split fields, and created timestamp. UTF-8 with BOM for Excel.

- **Budget month start day (pay-cycle months)**: Under **Settings**, **Budget month range** lets each user choose which calendar day the budget month begins (1-28). Default `1` is a normal calendar month. Example: `25` means the budget period is the 25th through the 24th of the following month (inclusive), so salary on the 25th opens the new budget month. Budget, income, expenses, summary, goals summary/progress, dashboard labels, and month navigation use this range; new/edited transactions get a `yyyy-MM` budget key from the transaction date and this rule. Postgres migration `0011_budget_month_start_day_pg.sql` on `users.budget_month_start_day` (applied by `db:push` when the column is missing).
- **Calendar multi-day events**: Optional **end date** (`calendar_events.end_date`, inclusive) for non-recurring events. Month view shows a **spanning pill** across the week row under the affected days; day schedule and dashboard tiles show the date range. Recurring templates still use a single day per occurrence (end date is cleared when recurrence is not “none”). Postgres migration `0010_calendar_event_end_date_pg.sql` (applied by `db:push` when `end_date` is missing).
- **Add hub (`/add`)**: Dedicated **Create new** screen (task, event, expense cards + Quick add) opened from the **center Add** control in the mobile bottom bar. List-item creation uses shared `AddListItemDialog` (shared/personal scope).
- **Budget page (mobile mockup)**: Summary card with larger donut + income/expense/balance rows; **Spending by category** tile (dots + progress bars); **Recent transactions** (reuses expense list styling); **Categories and allocations** section unchanged below the sticky allocate strip.
- **Lists overview**: `/lists` shows **My lists** with filter chips (All + per list), per-list progress and items, and **Open** to the list detail page (no auto-redirect to the first list only).
- **Dashboard stats strip**: Three tappable cards (open list tasks, today’s event count, month balance) under the greeting.
- **Docker Compose Watch**: `docker-compose.yml` adds an **app-dev** service (profile `watch`, `Dockerfile.dev`) with `develop.watch` rules: sync `src/`, `public/`, `drizzle/`; sync+restart for `next.config.ts`, `postcss.config.mjs`, `server.js`, `tsconfig.json`; rebuild on lockfile changes. Run `docker compose --profile watch up db app-dev --watch` for local dev with hot reload. Default `docker compose up` still uses production **app**.

### Changed

- **Mobile bottom navigation**: Layout is **Home, Calendar, [Add], Lists, Budget** (center Add navigates to `/add`; last slot is Budget instead of Summary). **Summary** remains in the hamburger / desktop sidebar. Bar uses a floating center pill, labels on mobile, and extra bottom padding for content.
- **App layout**: Removed per-request prefetch of categories/lists/split groups for the old nav quick-add menu; `/add` loads its own data.
- **Calendar UI**: Tighter mockup-style month cells (rounded-2xl, borderless transparent cells, light hover tint; selected/today state only on the day-number circle), larger header month title, schedule cards with clearer title/notes spacing and shadows. Multi-day spanning bars: no border, ring, or shadow on the bar. Month grid: denser week rows (shorter cells, tighter vertical gaps), `w-full` grids and day buttons so columns use the full card width, slightly reduced horizontal padding in the grid frame.
- **Lists list rows**: Check-circle toggle, date chip, compact quantity controls, icon delete, optional chevron to list detail.
- **Quick-add trigger** (`QuickAddTrigger`): Document-level **pointerdown** outside handler excludes the trigger element (fixes tap race where the menu closed then reopened). Refactored list-item dialog into `src/components/shared-lists/add-list-item-dialog.tsx` for reuse.

### Added

- **Calendar events (richer model + UI)**: Events support optional **end time**, **category** (lookup table `calendar_categories` with color hex for dots and schedule bars), **shared vs personal** visibility (`is_shared`: household vs creator-only), and **priority** (1-4). Month grid shows colored dots per category; day schedule uses a mockup-style layout (start/end times, vertical color bar, card, location pin, shared/personal icon). **GET /api/calendar/categories** lists categories. List and notifications respect visibility: API and dashboard show shared events plus the current user’s personal events; daily summary push is per-user; per-event reminders go to all users for shared events and only to the creator for personal events. Real-time “new event” push to the partner runs only for shared events. Postgres migration `0009_calendar_categories_and_event_fields_pg.sql` (applied by `db:push` when `calendar_events.end_time` is missing).
- **Accounts and Transfers**: Financial accounts system for tracking bank balances, savings, and credit. Create accounts (Bank, Savings, Credit) under **Settings** > **Accounts**. Link income and expenses to accounts when adding them; balances are computed from a ledger (`account_transactions`). Use **Transfer Money** from the dashboard Accounts tile or Settings > Accounts to move funds between accounts (e.g. bank to savings, pay down credit). Credit accounts show balance, limit, and available credit. All financial movement flows through `account_transactions`; balances are never stored directly. API: `GET/POST /api/accounts`, `GET /api/accounts/[id]/balance`, `GET /api/accounts/[id]/transactions`, `POST /api/transfers`.
- **Goals (Intent) + Contributions (Bridge)**: Added a Goals system to track intent separately from reality. Goals can be **Savings** (target + monthly target) or **Credit** (linked credit account + monthly payment target + optional APR). Contributions are *not expenses*: they are recorded as account movements (transfers/adjustments in `account_transactions`) and linked to goals via `goal_contributions`. Dashboard tiles show savings progress, monthly compliance, projected completion month, credit payoff estimate, and alerts when behind. New page: **Goals** (`/goals`). API: `GET/POST /api/goals`, `GET/PATCH/DELETE /api/goals/[id]`, actions `POST /api/goals/[id]/contribute|withdraw|pay|interest`, queries `GET /api/goals/summary`, `GET /api/goals/[id]/progress` (alias: `/projection`). Deterministic math drives projections/strategies; AI remains advisory only.
- **Dashboard Accounts Summary tile**: Shows totals by type (Bank, Savings, Credit) and Net, with a link to Transfer Money.
- **Dashboard account filter**: A dropdown on the dashboard (next to the month navigator) lets you filter by account: default is "All accounts"; you can switch to a specific account. Recent expenses and Income this month are then limited to that account. Pagination and month navigation preserve the selected account.
- **Budget-expense integration**: After adding an expense (quick-add or dialog), a toast notification shows how much budget remains in that category for the month. If the category is over budget, the toast is a warning with a "Go to Budget" action. Implemented with Sonner; only used for this notification (inline messages elsewhere unchanged).
- **Dashboard over-budget tile**: A warning card appears on the dashboard when any category is over budget for the selected month, listing each overspent category and amount over; the card links to the Budget page.
- **Category picker budget hints**: On the dashboard quick-add, the category picker shows remaining budget per category (e.g. "Groceries (R450 left)"). Overspent categories are shown in red with the amount over.
- **AI expense analysis (Gemini)**: Optional AI module for monthly expense analysis. Set `GEMINI_API_KEY` in the environment to enable. Uses **Gemini 2.5 Pro** (best free-tier model; may be slower). On the dashboard, an "Analyze spending" button sends the current month's budget summary and returns a short analysis (spending patterns, budget advice, anomalies). Rate-limited in-memory (5 calls per user per hour). If the key is not set, the button is hidden.
- **Shared UI primitives**: Added `AvatarCircle` and `SectionHeader` components to support the new UI mockups.
- **Home dashboard redesign (mockups)**: Updated the dashboard layout to match the provided “Good morning” Home mockup (greeting bar, split balance banner, over budget + today/next cards, inline quick add, and recent expenses card).
- **Calendar UI (mockups)**: Replaced the month/week/day calendar UI with a custom month grid + schedule list. Clicking a day opens the add-event dialog prefilled with that day.
- **Budget UI (mockups)**: Added a total budget donut chart, updated allocation progress bars to show `Spent/Allocated` with green/red states, and made allocation tiles expandable to reveal that month&apos;s transactions per category.

### Changed

- **Postgres-only database**: `DATABASE_URL` is now required. Use Postgres for all deployments.
- **Header (top bar)**: Order is now name, theme toggle, hamburger (mobile). Sign out is moved into the hamburger slide-out menu at the bottom.
- **Populate this month**: The "Populate this month" button is moved to the bottom of the dashboard (below the Income section).
- **Android PWA icon**: The maskable icon now uses a full green background (matching iOS) with the house graphic in the 80% safe zone, so Android adaptive icons match the iOS home-screen appearance. Regenerate with `npm run generate-pwa-icons`.
- **Dark UI styling**: Tuned dark theme colors (background/card/border/muted) to better match the provided mockups.

### Added (previous)

- **PWA install on iOS (standalone mode)**: Explicit Apple meta tags (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title`) and `<link rel="manifest" href="/manifest.json">` in the root layout so iOS Safari installs the app as a standalone PWA instead of a bookmark. Static `public/manifest.json` replaces the dynamic manifest route. iOS splash screen images (apple-touch-startup-image) for common iPhone and iPad sizes are generated by `npm run generate-pwa-icons` and linked in the layout for a branded launch screen.

- **PWA push notifications**: Web Push support so the app can send notifications when in the background or closed. The service worker handles `push` and `notificationclick` (opens the app or a given URL). Users enable notifications in **Settings** (Push notifications section): enable, send a test, or disable. Backend stores subscriptions per user (table `push_subscriptions`); VAPID keys are required (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). Generate keys with `npm run generate-vapid-keys` and add to env. API: `GET /api/push/vapid-public`, `POST /api/push/subscribe`, `POST /api/push/unsubscribe`, `POST /api/push/send` (test or server-triggered). Requires HTTPS and a supporting browser (iOS 16.4+ when installed as PWA).
- **Daily calendar notification (9am)**: If there is at least one calendar event today, a push is sent at 9am (configurable via `DAILY_NOTIFICATION_HOUR` and `TZ`) to all users who have push enabled. The notification lists the event name(s) and time(s). The in-process scheduler (`NotificationScheduler` in `instrumentation.ts`) runs this automatically; the endpoint `GET /api/cron/daily-calendar-notification` remains as a manual/fallback trigger. Protect with `CRON_SECRET` when calling the endpoint.
- **Per-event calendar reminders**: Calendar events can have a reminder (None, At event time, 5/10/15/30 min, 1 hour, 2 hours, 1 day before). The in-process scheduler runs every minute and sends a push to all users when an event's reminder time is reached. Sent reminders are stored in `sent_reminders` to avoid duplicates (e.g. recurring events).
- **Real-time push notifications**: When one user creates a todo (list item), a calendar event, or a split expense, the other user receives a push notification (e.g. "User One added 'Milk' to Shopping", "User One added event 'Dentist' on 2025-03-15", "User One added a split expense (R250)"). Notifications are fire-and-forget; failures do not affect the primary operation.
- **NotificationService**: Centralized server-side service (`src/lib/services/notification.service.ts`) for sending push notifications: `sendToUser`, `sendToAllExcept`, `sendToAll`. Handles VAPID configuration and removes stale subscriptions (410 Gone) on send. Used by the push send route, cron endpoint, scheduler, and real-time triggers.

### Changed

- **PWA install prompt (Gym-style)**: Install prompt now matches the pattern used in the Gym app for the "official" install notification on iOS: (1) iOS Safari only (not Chrome on iOS) via `isIOSSafari()`, (2) prompt appears after a 3-second delay, (3) two-step UI: compact bar with "How to Install" then expandable step-by-step instructions (Share, Add to Home Screen, Add), (4) dismiss uses sessionStorage so the prompt can show again in a new session. Added `src/lib/utils/device-detection.ts` (isIOS, isStandalone, isIOSSafari). On non-iOS, accepting install sets localStorage `pwa-installed` so the prompt is not shown again.

- **PWA manifest (iOS)**: Manifest aligned with iOS-friendly setup: added 180x180 icon (used for iOS home screen via layout apple link), orientation set to `portrait-primary`, and shortcuts for Dashboard, Expenses, and Summary. Layout apple icon now points to `icon-180x180.png`. Regenerate icons with `npm run generate-pwa-icons` to create the new 180x180 asset.

- **PWA manifest**: Switched from dynamic `manifest.ts` to static `public/manifest.json` for reliable iOS PWA recognition. Layout no longer exports `manifest` in metadata; the manifest is linked explicitly in `<head>`.
- **db:push**: Applies migration 0006 (calendar_reminders): adds `reminder_minutes` to `calendar_events` and creates `sent_reminders` table.
- **Lists**: Navigating to Lists now shows the default list (first list by sort order) directly. If there are no lists, the page shows a message with a link to Settings to add one. Add list and manage lists (create/delete) are in **Settings** under **Shared lists**. The list detail page includes a list switcher (links to other lists) when you have more than one list.
- **Calendar**: Toolbar (prev/next, Today, view switcher) uses smaller buttons and label on viewports up to 768px to reduce space on mobile.

### Added

- **Dashboard calendar tile**: A small tile on the dashboard shows today's calendar events (time and name). If there are none, it shows "No events today". The tile links to the Calendar page.
- **Quick-add FAB**: Floating action button (plus icon) at the bottom-left on all app screens. Click to open a menu: **Expense**, **List item**, or **Calendar event**. Choosing an option opens the relevant modal (expense quick-add with category, list item with list picker and label/quantity, or new calendar event form). Data is added and the current page refreshes; calendar events invalidate the calendar query so the calendar view updates when open.
- **Shared lists**: Household-wide lists that all authenticated users can access. Create and delete multiple lists; add items with label and quantity (plus/minus to change quantity). Click an item to mark it complete (strikethrough and move to bottom). Delete individual items or use "Delete all completed" per list. Lists appear in the main nav under "Lists".
- **Docker**: Entrypoint now runs `db:push` when `DATABASE_URL` is set so pending Postgres migrations (e.g. shared_lists) are applied on container start.
- **Mobile nav**: Bottom bar reduced to 4 icons (Home, Calendar, Lists, Summary). Home links to Dashboard. Hamburger menu shows Dashboard, Expenses, Splits, Budget, Mortgage, and Settings. Desktop sidebar unchanged (full list). Hamburger panel z-index raised so it appears above content.

