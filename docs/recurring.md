# Regular bills and income

Set up in **Settings → Recurring income** and **Recurring expenses**. Each template has an amount, a day of the month and, if you like, the account the money moves through.

## When they are recorded

- On their day, for everyone, whether or not budgeting is on. The in-process scheduler (`NotificationScheduler`) runs `PopulationService.recordDue` for every household when the server starts and then hourly, under a Postgres advisory lock.
- Opening a new month and saving a template also run it for that person, so nothing waits for the next hour.
- A day the month does not have (the 31st in April) becomes its last day.
- If the server was down, the days it missed are recorded with their proper dates, up to twelve months back.

Before migration `0058` they were all recorded when someone opened a new budget month, future ones included. People with budgeting off never got any, and account balances never moved.

## Once each

Every template stores the date of its next one (`next_date`). Recording moves that date on and writes the spend or income in the same transaction, and the move only succeeds from the date it expected, so two servers cannot both do it. Deleting a recorded bill does not bring it back.

- Changing the day keeps the month the next one was due in.
- The onboarding income step records this month's salary itself, so its template starts the following month.
- If the chosen account is no longer yours or shared with you, the bill is recorded without an account.
