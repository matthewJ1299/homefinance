# Password management

Related: [admin-portal](./admin-portal.md), [onboarding](./onboarding.md).

## Model

| Column | Purpose |
|--------|---------|
| `users.must_change_password` | When true, user is redirected to `/change-password` before any app route |
| `users.password_changed_at` | Timestamp of last voluntary change |

Passwords are hashed with bcrypt (12 rounds, `BCRYPT_ROUNDS`). Minimum length 10 characters (Zod in `src/lib/validators/password.schema.ts`).

## Flows

### Forced change (admin reset or new temp password)

1. Admin resets the password from **Manage** on `/admin/users` or a house's page, or creates someone and leaves the password blank. The generated password is shown once, in a dialog with a copy button; only its hash is stored and it is never logged.
2. User signs in → middleware and `(app)/layout` redirect to `/change-password`.
3. User sets a new password (no current password field) → `must_change_password` cleared.

### Voluntary change (Settings)

**Settings → Profile → Change password** uses `ChangePasswordForm` and `changePasswordAction` with current-password verification via `PasswordService.changeOwnPassword`.

## Service

`src/lib/services/password.service.ts` — `changeOwnPassword`, `adminResetPassword`, `verifyPassword`.

## Public registration

`/register` creates a pending household with a user-chosen password (not temp). Approval is separate from password policy; see [admin-portal](./admin-portal.md).

## Other devices

Changing a password, or having it reset, signs out every other session. The session carries a keyed stamp of the password hash (`src/lib/access/password-stamp.ts`), and `auth()` refuses a session whose stamp no longer matches. The browser that made the change gets the new stamp through `updateSession`, so it stays signed in.

Sessions from before this was added have no stamp, so everyone signs in once after that deploy.
