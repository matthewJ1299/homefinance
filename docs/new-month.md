# Starting a new month

`/new-month` appears once, the first time someone who budgets opens Home after their budget month turns. Everything on it is optional: **Skip** opens the month with the defaults.

## 1. How much do you actually have?

One box per account you own (`MonthBalanceCheck`). The app shows its own balance and you type the bank's. For a credit account you type what you owe.

| Answer to a gap | What it does |
|---|---|
| A spend I forgot | A normal spend from that account, in the category you pick |
| Money I didn't log | Income into that account |
| It was like that before I started | The account's starting balance. Offered once per account, and the budget doesn't change |
| I don't know | One visible line: an Unaccounted spend if money is missing, or income if there is more |

- Entries default to the last day of the month that is ending. The figures below the boxes come from that month, so they update as you answer.
- A gap can have several causes. Change the amount and save each one; what is left is asked about again.
- **Check** on the Accounts page uses the same service (`BalanceCheckService`), dated today.

## 2. Last month

What went over, with the choice to cover it, and what carries into the same categories.

## 3. Left from last month

Last month's unassigned money, when there was any. Unticked by default: the app never moves it by itself. Ticking it passes `useLeftover` to `openBudgetMonth`, which works the figure out again as the month opens and stores it in `budget_month_opens.leftover_carried_minor`. From then on:

`unassigned = income + leftover - assigned - carried overspend`

It isn't offered after skipping a month, because the figure depends on months that haven't been opened yet.
