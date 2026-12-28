"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatRand } from "@/lib/utils/currency";
import type { AccountType, AccountWithBalance } from "@/lib/types";
import { TransferMoneyModal } from "./transfer-money-modal";
import { toast } from "sonner";
import { normalizeNumericId } from "@/lib/utils/accounts-api";
import { AccountCreateFields } from "@/components/accounts/account-create-fields";
import { AccountSharingSwitch } from "@/components/accounts/account-sharing-switch";
import { BalanceCheckSheet } from "@/components/accounts/balance-check-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import type { HouseholdMember } from "@/lib/types/household-member";
import { validateAccountCreateDraft } from "@/lib/utils/account-create";

export function AccountsManage({
  otherMembers = [],
  currentUserId,
}: {
  otherMembers?: HouseholdMember[];
  /** Who is reading. Ownership decides who may reconcile a shared account. */
  currentUserId?: number;
}) {
  const router = useRouter();
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [primaryAccountId, setPrimaryAccountId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<AccountType>("bank");
  const [newCreditLimit, setNewCreditLimit] = useState("");
  const [newBalance, setNewBalance] = useState("");
  const [newIsShared, setNewIsShared] = useState(false);
  const [checkAccount, setCheckAccount] = useState<AccountWithBalance | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);

  const fetchAccounts = async () => {
    const res = await fetch("/api/accounts");
    if (res.ok) {
      const data = await res.json();
      setAccounts(data.accounts ?? []);
      setPrimaryAccountId(normalizeNumericId(data.primaryAccountId));
    }
    setLoading(false);
  };

  const handleSetPrimary = (id: number) => {
    startTransition(async () => {
      const snapshot = primaryAccountId;
      setPrimaryAccountId(id);
      const res = await fetch("/api/accounts/primary", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: id }),
      });
      if (res.ok) {
        await fetchAccounts();
        router.refresh();
        toast.success("Main account changed.");
      } else {
        setPrimaryAccountId(snapshot);
        const err = await res.json();
        toast.error(err.error ?? "That didn't save. Try again.");
      }
    });
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleCreate = () => {
    const validated = validateAccountCreateDraft({
      name: newName,
      type: newType,
      creditLimitInput: newCreditLimit,
      balanceInput: newBalance,
    });
    if (!validated.ok) {
      toast.error(validated.error);
      return;
    }

    startTransition(async () => {
      const snapshot = accounts;
      const tempId = -Date.now();
      setAccounts((prev) => [
        ...prev,
        {
          id: tempId,
          name: validated.value.name,
          type: validated.value.type,
          ownerUserId: 0,
          creditLimit: validated.value.creditLimitMinorUnits,
          isShared: newIsShared,
          createdAt: new Date().toISOString(),
          balance: validated.value.startingBalanceMinorUnits ?? 0,
        },
      ]);
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: validated.value.name,
          type: validated.value.type,
          creditLimit: validated.value.type === "credit" ? validated.value.creditLimitMinorUnits : null,
          isShared: newIsShared,
          startingBalance: validated.value.startingBalanceMinorUnits,
        }),
      });
      if (res.ok) {
        setNewName("");
        setNewType("bank");
        setNewCreditLimit("");
        setNewBalance("");
        setShowAdd(false);
        await fetchAccounts();
        router.refresh();
        toast.success("Account created.");
      } else {
        setAccounts(snapshot);
        const err = await res.json().catch(() => ({}));
        toast.error(err.error ?? "Failed to create account.");
      }
    });
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this account? It must have a zero balance.")) return;
    startTransition(async () => {
      const snapshot = accounts;
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      const res = await fetch(`/api/accounts/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchAccounts();
        router.refresh();
        toast.success("Account deleted.");
      } else {
        setAccounts(snapshot);
        const err = await res.json();
        toast.error(err.error ?? "Failed to delete account.");
      }
    });
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading accounts...</p>;
  }

  return (
    <div className="space-y-4">
      {accounts.length === 0 && !showAdd ? (
        <EmptyState
          title="No accounts yet"
          message="Add the ones you use, and spends can come off the right balance."
        />
      ) : null}

      {accounts.length > 0 ? (
        <Card className="flex flex-wrap items-end justify-between gap-3 rounded-3xl bg-emphasis p-5 text-emphasis-foreground">
          <div>
            <h2 className="font-sans text-sm font-medium">In all, less what you owe</h2>
            <p className="mt-1 font-display text-[min(1.875rem,9vw)] font-semibold leading-none tracking-tight tabular-nums">
              {formatRand(accounts.reduce((sum, a) => sum + a.balance, 0))}
            </p>
          </div>
          {accounts.length > 1 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTransferModalOpen(true)}
              className="h-11 rounded-full px-4"
            >
              Move money
            </Button>
          ) : null}
        </Card>
      ) : null}

      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
        {accounts.map((acc) => {
          const isPrimary = primaryAccountId === acc.id && accounts.length > 1;
          const isMine = currentUserId == null || acc.ownerUserId === currentUserId;
          const owes = acc.type === "credit" && acc.balance < 0;
          return (
            <li key={acc.id}>
              <Card className="flex h-full flex-col gap-3 rounded-3xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <div className="min-w-[8rem] flex-1">
                    <h3 className="text-lg font-semibold tracking-tight">{acc.name}</h3>
                    <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                      <span className="capitalize">{acc.type}</span>
                      {isPrimary ? (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          Main
                        </span>
                      ) : null}
                      {acc.isShared ? (
                        <span className="rounded-full bg-success-surface px-2 py-0.5 text-xs font-semibold text-success">
                          Shared
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <p
                      className={cn(
                        "text-xl font-semibold tabular-nums",
                        acc.balance < 0 && !owes && "text-destructive"
                      )}
                    >
                      {formatRand(owes ? -acc.balance : acc.balance)}
                    </p>
                    {acc.type === "credit" ? (
                      <p className="text-xs text-muted-foreground">
                        {owes ? "owed" : "in credit"}
                        {acc.creditLimit != null
                          ? ` · ${formatRand(acc.availableCredit ?? acc.creditLimit + acc.balance)} available`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {/* A shared account has one real bank balance and two people.
                      Two people accepting two gaps would write two adjustment
                      rows for one truth, so the check stays with the owner. */}
                  {isMine ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setCheckAccount(acc)}
                      disabled={isPending}
                      className="h-11 rounded-full px-4"
                    >
                      Check
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">Checked by the owner</span>
                  )}
                  {accounts.length > 1 && !isPrimary ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => handleSetPrimary(acc.id)}
                      disabled={isPending}
                      className="h-11 rounded-full px-3"
                    >
                      Make main
                    </Button>
                  ) : null}
                  {acc.balance === 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="ml-auto h-11 rounded-full px-3 text-destructive"
                      onClick={() => handleDelete(acc.id)}
                      disabled={isPending}
                    >
                      Delete
                    </Button>
                  ) : null}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {accounts.length > 1 ? (
        <p className="px-1 text-sm text-muted-foreground">
          New spends and income start on your main account. Only an empty account can be deleted.
        </p>
      ) : null}

      <BalanceCheckSheet
        account={checkAccount}
        onOpenChange={(open) => !open && setCheckAccount(null)}
      />

      {showAdd ? (
        <Card className="space-y-4 rounded-3xl p-5">
          <AccountCreateFields
            name={newName}
            onNameChange={setNewName}
            type={newType}
            onTypeChange={setNewType}
            creditLimitInput={newCreditLimit}
            onCreditLimitInputChange={setNewCreditLimit}
            balanceInput={newBalance}
            onBalanceInputChange={setNewBalance}
          />
          <AccountSharingSwitch
            isShared={newIsShared}
            onChange={setNewIsShared}
            otherMembers={otherMembers}
            disabled={isPending}
          />
          <div className="flex gap-2">
            <Button onClick={handleCreate} disabled={isPending || !newName.trim()}>
              {isPending ? "Adding..." : "Add account"}
            </Button>
            <Button variant="outline" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      ) : (
        <Button variant="outline" onClick={() => setShowAdd(true)} className="h-11 rounded-full px-4">
          Add account
        </Button>
      )}

      <TransferMoneyModal
        open={transferModalOpen}
        onOpenChange={setTransferModalOpen}
        accounts={accounts}
        onSuccess={() => {
          fetchAccounts();
          router.refresh();
        }}
      />
    </div>
  );
}
