"use client";

import { AvatarCircle } from "@/components/ui/avatar-circle";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ExpenseWithDetails } from "@/lib/types";
import type { Category } from "@/lib/types";
import { formatRand } from "@/lib/utils/currency";
import { cn } from "@/lib/utils";
import { Trash2, Pencil } from "lucide-react";
import { deleteExpense, getExpenseForEdit } from "@/lib/actions/expense.actions";
import { Button } from "@/components/ui/button";
import { EditExpenseDialog } from "./edit-expense-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";

interface ExpenseItemProps {
  expense: ExpenseWithDetails;
  showOwner?: boolean;
  showDelete?: boolean;
  categories?: Category[];
  otherUserName?: string;
  className?: string;
  onOptimisticRemoveExpense?: (expense: ExpenseWithDetails) => () => void;
  onOptimisticUpsertExpense?: (next: ExpenseWithDetails) => () => void;
}

export function ExpenseItem({
  expense,
  showOwner = false,
  showDelete = true,
  categories = [],
  otherUserName,
  className,
  onOptimisticRemoveExpense,
  onOptimisticUpsertExpense,
}: ExpenseItemProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editAllocations, setEditAllocations] = useState<
    Array<{ userId: number; userName: string; amount: number }> | undefined
  >(undefined);
  const name = expense.userName ?? "";
  const isSplit = Boolean(expense.splitGroupId);
  const isTemp = expense.id < 0;

  const handleEdit = () => {
    if (isSplit) {
      startTransition(async () => {
        const result = await getExpenseForEdit(expense.id);
        if (result.success) {
          setEditAllocations(result.allocations);
          setEditOpen(true);
        } else {
          toast.error(result.error);
        }
      });
    } else {
      setEditAllocations(undefined);
      setEditOpen(true);
    }
  };

  const handleDelete = () => {
    if (isTemp) return;
    setDeleteOpen(true);
  };

  const confirmDelete = () => {
    const rollback = onOptimisticRemoveExpense?.(expense);
    startTransition(async () => {
      const result = await deleteExpense(expense.id);
      if (result.success) {
        toast.success("Expense deleted.");
        setDeleteOpen(false);
        void router.refresh();
      } else {
        rollback?.();
        toast.error(result.error);
      }
    });
  };

  return (
    <>
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 border-b border-border/50 last:border-0",
          className
        )}
      >
        <div className="flex items-center gap-3 min-w-[8rem] flex-1">
          <AvatarCircle userId={expense.userId} name={name} />
          <div className="min-w-0 flex-1">
            {showOwner && (
              <span className="text-xs text-muted-foreground block truncate">{name}</span>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm block truncate">{expense.categoryName}</span>
              {isSplit && (
                <span
                  className="shrink-0 text-[0.625rem] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                  title="Split expense"
                >
                  Split
                </span>
              )}
            </div>
            {expense.note && (
              <span className="text-xs text-muted-foreground truncate block">{expense.note}</span>
            )}
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-2">
          <span className="font-medium">{formatRand(expense.amount)}</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={handleEdit}
            disabled={isPending || isTemp}
            title="Edit expense"
            aria-label="Edit expense"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          {showDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
              onClick={handleDelete}
              disabled={isPending || isTemp}
              title="Delete expense"
              aria-label="Delete expense"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <EditExpenseDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        expense={expense}
        allocations={editAllocations}
        categories={categories}
        otherUserName={otherUserName}
        onOptimisticUpsertExpense={onOptimisticUpsertExpense}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete expense"
        description="This cannot be undone."
        confirmLabel="Delete"
        destructive
        isPending={isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
