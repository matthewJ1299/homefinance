# Shared costs

## A shared spend

The payer's budget takes only the payer's own share, straight away. Everyone else's share is a debt in `split_allocations`. The full amount leaves the payer's account, so until they are paid back their accounts hold less than their budget says. Home shows that gap.

## A repayment

`SplitService.settle` writes three records in one transaction:

| | Payer | Recipient |
|---|---|---|
| Budget | A spend in **Splits**. Their share reaches their budget now. | Nothing. Their own share was taken at the time. |
| Transactions | "Settlement to …" | "Repayment", with the payer's name |
| Account | Down, if they chose one | Up, in their main account, only if the payer chose one |

The recipient's row lives in `income`, linked by `split_settlements.income_id`. `IncomeEntry.isRepayment` is true for it. **Anything that adds up income must leave it out**; `IncomeService.getByMonth().totals` already does. Lists of money in and out keep it.

Only the payer can record, edit or delete a repayment. An edit cannot go past what would be owed without it. A delete removes the settlement first, because it points at the other two.

## The statement

`getStatementSinceLastSettlement` lists items since the day after the last repayment, and returns `carriedOver` for whatever those items do not explain, such as the rest of a part-payment. Items plus `carriedOver` always equal the balance.
