# Two-step sign-in and failed sign-ins

Related: [passwords](./passwords.md), [admin-portal](./admin-portal.md).

## Who has to use it

Required for super-admins, optional for everyone else (**Settings → Profile**). A super-admin without it is sent to `/set-up-two-factor`, and `auth()` reports `isSuperAdmin = false` until it is on, so admin actions are refused too, not only the pages.

`ADMIN_TWO_FACTOR_OPTIONAL=1` lifts the rule for local development and the E2E suite. Never set it on a real server.

## Setup

1. Enter the password, scan the QR code (or type the key), confirm one code.
2. Save ten recovery codes, shown once.
3. Sign in again with a code. Every session that signed in without one stops working, including the current one: `auth()` refuses a session whose token lacks `usedTwoFactor` once it is on.

## What is stored

| Table | Notes |
|---|---|
| `user_two_factor` | Secret, AES-256-GCM, bound to the user id. `last_used_step` stops a code being used twice. |
| `user_recovery_codes` | SHA-256 only. Each works once. |

The key is `TWO_FACTOR_ENCRYPTION_KEY`, or `AUTH_SECRET` when that is unset. **Changing whichever is in use makes every stored secret unreadable.** Recovery codes still work, and the reset below fixes the rest.

## Lost phone

1. A recovery code, in the same box as the app code.
2. Another super-admin: **Manage → Reset two-step**. Recorded in Activity. Make sure it is really that person asking.
3. On the server, when no admin can get in:

   ```bash
   npm run auth:reset-2fa -- someone@example.com
   ```

   In Coolify, run it from the app container's terminal. It also lifts any sign-in block on that email.

## Failed sign-ins

`SignInGuard` counts failures over 15 minutes. Wrong passwords and wrong codes both count, at sign-in and in Settings.

| Limit | Failures | Why |
|---|---|---|
| One email from one IP address | 5 | The usual case |
| One email from anywhere | 30 | Higher, so a stranger cannot easily keep someone out of their own account |
| One IP address, any email | 50 | Someone trying many accounts |

While blocked, the password is not looked at, so even the right one is refused. Attempts made while blocked do not extend it.

Reaching the first or second limit adds an entry to `/admin/sign-ins` and pushes to super-admins (at most ten pushes an hour; the rest are still listed). It records the email tried, whose account it is, the IP address, the browser and the time. **Passwords and codes are never recorded**, because a failed one is often the real one with a typo. Attempts are deleted after 30 days; alerts are kept.

The IP address is the last `X-Forwarded-For` entry, as in [registration](./registration.md).
