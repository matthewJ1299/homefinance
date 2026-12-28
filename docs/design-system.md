# Design system (HomeFinance)

Tokens live in [src/app/globals.css](../src/app/globals.css). Tailwind 4 maps semantic colors via `@theme inline`.

## Page chrome

- **Title:** use `PageHeader` from `src/components/ui/page-header.tsx` (1.75rem)
- **Section title:** use `SectionHeader` from `src/components/ui/section-header.tsx`
- **Fonts:** Instrument Sans for text, Bricolage Grotesque for `h1`, `h2` and anything with `font-display`. Both are loaded in `src/app/layout.tsx`
- **Width:** the shell is `max-w-6xl`. Home, Calendar and Lists use two columns from `lg`. Give those grids `grid-cols-[minmax(0,1fr)]` below `lg`, or a long name widens the page on a phone
- **Mobile bottom nav clearance:** `pb-24 md:pb-6` on scrollable pages

## Surfaces

- Use `Card`. It has no visible border: it separates from the page by colour, in both themes
- Base styles belong in `@layer base` in `globals.css`. Outside a layer they beat every utility, which is how one `* { border-color }` rule used to switch off all custom border colours

## Home has two layouts

Someone with budgeting on (`users.home_mode = 'budget'`) sees what is left to spend first. Everyone else sees the family first: today's events, the busiest list, then money. The setting is per person, so two people in one house can differ.

## People

Each person has one colour across the app: avatars, calendar events and calendar filters. It comes from their position in the household (`src/lib/people/tone.ts`), so it does not change when someone is renamed. In a client component, `usePersonTone()` returns a class that sets `bg-person-surface`, `text-person-text` and `bg-person-mark`. Colour is never the only signal: the name or initials are always there too.

Calendar events take the colour of whoever added them. An event does not record who it is for.

## Illustrations

`src/components/illustrations` holds small inline SVGs. `src/lib/illustrations/match.ts` picks one from the words in a list or event name ("groceries", "dentist"). They are decoration only: `aria-hidden`, and nothing depends on which one matched. No match on an event means no picture.

## Semantic colour tokens

Beyond the shadcn set, the UX pass added three pairs. Use them rather than
hard-coded greens and ambers, because both themes are defined for each.

| Token | Means |
|-------|-------|
| `--success` / `--success-surface` | On track, settled up, saved |
| `--warning` / `--warning-surface` | Needs attention but nothing is broken yet |
| `--emphasis` / `--emphasis-foreground` | The one figure a screen is about |
| `--hero` | The green panel behind the one figure on the budget Home |
| `--nav` | The dark bottom bar and sidebar |
| `--sun` | The yellow add button and the current sidebar item |
| `--sheet` / `--sheet-edge` / `--scrim` | Bottom-sheet surface, its top edge, and the backdrop |

Shadows do nothing on the dark background, so a sheet separates from the page
by surface and edge, never by shadow.

## Shared components

| Component | Path | Use for |
|-----------|------|---------|
| `PageHeader` | `components/ui/page-header.tsx` | Page title + optional actions |
| `EmptyState` | `components/ui/empty-state.tsx` | No data messaging |
| `Sheet` | `components/ui/sheet.tsx` | Bottom sheet — the default for anything with more than one field (Add, category, settle, balance check) |
| `Dialog` | `components/ui/dialog.tsx` | Centred modal, for the older forms that have not moved to a sheet |
| `ConfirmDialog` | `components/ui/confirm-dialog.tsx` | Destructive confirms (prefer over `window.confirm`) |
| `SelectField` | `components/ui/select-field.tsx` | Styled native `<select>` |
| `AvatarCircle` | `components/ui/avatar-circle.tsx` | A person, by initials, in their colour. Pass `userId` where it is known |
| `TickBox` | `components/ui/tick-box.tsx` | The large checkbox on list items |
| `Ring` | `components/ui/ring.tsx` | How much of a category is left |

Both `Sheet` and `Dialog` render a native `<dialog>` through a portal, so they
stay in the DOM when closed. Anything selecting one in a test must use
`dialog[open]` or `getByRole("dialog")`.

## Feedback

- Success/error: **Sonner toasts** (`toast.success` / `toast.error`)
- Avoid inline `message === "saved"` when a toast already fires (see [mutations-ux.md](./mutations-ux.md))

## Dates and money

- Display dates: `formatDisplayDate()` in [src/lib/utils/date.ts](../src/lib/utils/date.ts)
- Display money: `formatRand(cents)` in [src/lib/utils/currency.ts](../src/lib/utils/currency.ts)
- All stored amounts are **integer cents**

## Naming

Two rules the UX pass introduced, both of which came from real bugs:

- **One concept, one word, everywhere.** The same figure was once "Budget" on
  the dashboard, "month balance" in the greeting and "to be allocated" on the
  Budget page — three names for two different meanings.
- **Never name a figure after its calculation.** "Base to assign", "rollover
  adjustment" and "prior month cash overspend" were implementation names that
  leaked into the UI.

| Concept | Word |
|---|---|
| `assigned + carriedIn - spent` | **Left** (in a category) |
| That summed across categories | **Left to spend** on Home, **Left in your categories** in its breakdown |
| `income - assigned` | **Left to give a job**; at zero, "Every rand has a job" |
| Negative unassigned | **You've promised more than you have** |
| Auto-allocate | **Spread it for me** |
| A category's budget amount | **Assigned** |

## Navigation labels

Route labels are the user's words, not the developer's.

| Route | Label |
|---|---|
| `/dashboard` | **Home** |
| `/expenses` | **Transactions** (income lives here too) |
| `/splits` | **Shared costs** |
| `/recon` | **From your bank** |
| `/reports` | **Reports** (replaced Summary) |
| `/goals` | **Goals** — a filtered view of Budget, not a separate feature |

## The budget model

One line of arithmetic drives most of the UI, and it is worth knowing before
touching any figure on Home or Budget:

```
available = assigned + carriedIn - spent
```

- A **leftover** stays in its own category: `openMonth` writes it into the next
  month's `carried_in_minor` once, at open, and never recomputes it on read --
  so a closed month cannot change retroactively.
- An **overspend** does not carry in-category. It is summed and deducted from
  the next month's unassigned money, so a category never reads as over budget
  before a rand has been spent in it.
- `spent` is **your own share**, not the whole bill. A shared spend puts only
  your share in your envelope; every other share becomes a debt row.

The old `computePriorMonthCashOverspend` / `rolloverAdjustment` model is gone.
The ERD is in [README.md](../README.md); `/how-this-works/rollover` is the same
explanation written for the person using the app.

## Related

- [mutations-ux.md](./mutations-ux.md)
- [database.md](./database.md)
