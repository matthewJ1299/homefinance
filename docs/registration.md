# Registration

Nobody gets into HomeFinance without a super-admin approving them. There are two ways in, both at `/register`.

| | New house (`/register`) | Joining (`/register?invite=<token>`) |
|---|---|---|
| Household | created `pending` | already `active`, untouched |
| Person | `account_status = active`, `household_role = owner` | `account_status = pending`, `household_role = member` |
| What gets approved | the house (its owner comes with it) | the person |

Both sign the person in and land on `/pending-approval`. `auth()` returns no session until they are active, so nothing else opens.

## Invites

- Only the SHA-256 of the token is stored (`household_invites.token_hash`).
- An invite may be bound to one email address. The form locks the field; `RegistrationService.joinByInvite` is what enforces it, ignoring case.
- Used, expired, cancelled, unknown and empty tokens, and invites to a house that is not active, all show the same "doesn't work any more" screen with a link to set up a new house.
- A form that carries an `invite` field is always an attempt to join. If the invite is bad it fails; it never becomes a new house.
- Creating the user and spending the invite share one transaction. If someone else spent it first, the user insert rolls back too.

## Limits

- Five successful registrations per hour per address, in memory (`src/lib/access/registration-limits.ts`). Each replica counts separately and a restart clears it. The address is the last `X-Forwarded-For` entry, the one Traefik adds. If another proxy is ever put in front of Traefik, that entry becomes the proxy and everyone shares one allowance.
- Loopback addresses are not limited, so local development and Playwright work.
- New houses are refused while 100 are waiting for approval. Approve or reject some to reopen. Invites are not affected.
- A hidden `website` field catches simple bots.
- Passwords are 10 characters or more, and at most 72 bytes because bcrypt ignores the rest.

## Telling super-admins

After the response is sent, every active super-admin with push enabled gets a notification that opens `/admin` (`kind: "admin"`). A failure, or missing VAPID keys, is logged or skipped and never affects the registration. The person waiting is not notified of the outcome, and `/pending-approval` says so; its **Check again** button re-reads their status.

## Sign-in redirects

`/login?callbackUrl=` only follows paths on this site (`src/lib/access/safe-callback-path.ts`).
