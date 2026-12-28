-- Repayments used to write a negative spend in one of the recipient's
-- categories as well as money in. The recipient's budget had only ever taken
-- their own share, so both were extra. Nothing else in the app writes a negative
-- spend with this note, and people cannot enter a negative amount.
--
-- Data only, and a no-op the second time.
DELETE FROM expenses e
 WHERE e.amount < 0
   AND e.note LIKE 'Repaid by %'
   AND e.account_id IS NULL
   AND e.split_group_id IS NULL
   AND EXISTS (
     SELECT 1 FROM split_settlements s
      WHERE s.household_id = e.household_id AND s.recipient_user_id = e.user_id
   );
