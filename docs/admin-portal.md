# Admin portal

Related: [feature-access](./feature-access.md), [passwords](./passwords.md), [multi-household](./multi-household.md).

Super-admins (`users.is_super_admin`) approve registrations and manage every house and person at `/admin/*`. Features are sold per house, never per person.

## Screens

| Route | Purpose |
|-------|---------|
| `/admin` | Goes to Approvals |
| `/admin/approvals` | Houses and people waiting, plus the 20 most recently rejected of each. The number waiting also shows on Home and beside **Admin** in the menu. Rejecting or suspending can include a reason, which the person sees when they sign in (`access_note`) |
| `/admin/houses` | All houses; create an empty one |
| `/admin/houses/[id]` | One house: access, people, name, entitlements, recent activity |
| `/admin/users` | Everyone; filter by name/email, house and status; create a house with its owner, or add a person |
| `/admin/sign-ins` | Repeated failed sign-ins; see [two-factor](./two-factor.md) |
| `/admin/activity` | The last 100 admin changes |
| `/admin/features`, `/admin/feedback`, `/admin/queries` | Catalogue, feedback inbox, row counts |

The Approvals badge in the nav counts pending houses plus pending people.

## Approval

| Who registers | House | Person | What the admin approves |
|---|---|---|---|
| Someone starting a house | `pending` | `active` | The house |
| Someone joining by invite | already `active` | `pending` | The person |

Houses (`approval_status`) and people (`account_status`) share the same transitions:

| From | To |
|---|---|
| `pending` | `active` (Approve), `rejected` (Reject) |
| `active` | `suspended` (Suspend) |
| `suspended` | `active` (Reinstate) |
| `rejected` | `active` (Approve) |

`auth()` reads both on every request, so a change takes effect on that person's next request.

- The **first** approval turns on Mortgage and Goals, unless entitlements were already saved for the house. Reinstating never touches entitlements.
- There is no "delete house". Suspending is reversible, and this is financial data.

## Rules

Enforced in `src/lib/services/admin/`, not just hidden in the UI:

- At least one active super-admin always remains.
- Nobody can suspend themselves, or remove their own super-admin access or ownership, from here.
- A house with active members keeps at least one active owner. The first person into an empty house becomes its owner.
- A person can only be moved while they have no records. The composite tenant keys refuse the rest (`23503`), and `hasLooseRecords` covers the tables that name a user without one. A new table with a plain `user_id` reference belongs in that check. Their records are never moved or deleted; invite links they made are revoked, and links they used stop naming them.

Each change to a person locks the house rows in id order, then everyone in those houses plus every super-admin, and checks the rule on what it locked. Anything else that changes a member's role or status should lock the house row first too, or two "last owner" checks can pass at once.

## Mutations

Actions in `src/lib/actions/admin/*` go through `adminAction`: super-admin check, Zod parse, service call, revalidate. An `AdminRuleError` reaches the admin in its own words; anything else is logged and shown as generic text in production.

On the client, `useAdminAction` supplies the pending state and the toast. An open sheet covers toasts, so a sheet either closes when the action settles or shows `error` itself.

## Audit

Every change writes to `admin_audit_log` in the same transaction. `detail` is a finished phrase shown as is, and never contains a password. A move is recorded against both houses.
