"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  updateList,
  deleteList,
  deleteCompletedListItems,
} from "@/lib/actions/shared-list.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddItemForm } from "./add-item-form";
import { HomeListChoice, useHomeList } from "./home-list-choice";
import { SharedListSortableItemList } from "./shared-list-sortable-item-list";
import type { SharedList } from "@/lib/repositories/interfaces/shared-list.repository";
import type { SharedListItem } from "@/lib/repositories/interfaces/shared-list-item.repository";
import type { Note } from "@/lib/types/note";
import { usePropSyncedState } from "@/hooks/use-prop-synced-state";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { formatRand } from "@/lib/utils/currency";
import { useAddSheet } from "@/components/add/add-sheet-context";

interface ListDetailProps {
  list: SharedList;
  items: SharedListItem[];
  notesByItemId: Record<number, Note[]>;
  homeListId: number | null;
  /** What's left in the list's category, for the "Done shopping?" card. */
  categoryName?: string | null;
  categoryAvailable?: number | null;
}

export function ListDetail({
  list,
  items,
  notesByItemId,
  homeListId,
  categoryName,
  categoryAvailable,
}: ListDetailProps) {
  const addSheet = useAddSheet();
  const home = useHomeList(homeListId);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingName, setEditingName] = useState(false);
  const [editName, setEditName] = useState(list.name);
  const [message, setMessage] = useState<"saved" | "error" | null>(null);
  const [errorText, setErrorText] = useState("");

  const [itemsState, setItemsState] = usePropSyncedState(items);
  const [notesState] = usePropSyncedState(notesByItemId);
  const completedCount = itemsState.filter((i) => i.completed).length;

  const optimisticUpsertItem = useCallback(
    (next: SharedListItem) => {
      const snapshot = itemsState;
      setItemsState((prev) => {
        const idx = prev.findIndex((i) => i.id === next.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = next;
          return copy;
        }
        return [next, ...prev];
      });
      return () => setItemsState(snapshot);
    },
    [itemsState, setItemsState]
  );

  const optimisticRemoveItem = useCallback(
    (item: SharedListItem) => {
      const snapshot = itemsState;
      setItemsState((prev) => prev.filter((i) => i.id !== item.id));
      return () => setItemsState(snapshot);
    },
    [itemsState, setItemsState]
  );

  const handleSaveName = () => {
    const name = editName.trim();
    if (!name || name === list.name) {
      setEditingName(false);
      return;
    }
    setErrorText("");
    startTransition(async () => {
      const result = await updateList(list.id, { name });
      if (result.success) {
        setEditingName(false);
        setMessage("saved");
        setTimeout(() => setMessage(null), 2000);
        toast.success("List updated.");
        void router.refresh();
      } else {
        setErrorText(result.error);
        setMessage("error");
        toast.error(result.error);
      }
    });
  };

  const handleDeleteList = () => {
    if (
      !confirm(
        `Delete list "${list.name}" and all its items? This cannot be undone.`
      )
    )
      return;
    setErrorText("");
    startTransition(async () => {
      const result = await deleteList(list.id);
      if (result.success) {
        router.push("/lists");
        toast.success("List deleted.");
        void router.refresh();
      } else {
        setErrorText(result.error);
        setMessage("error");
        toast.error(result.error);
      }
    });
  };

  const handleDeleteCompleted = () => {
    setErrorText("");
    const snapshot = itemsState;
    setItemsState((prev) => prev.filter((i) => !i.completed));
    startTransition(async () => {
      const result = await deleteCompletedListItems(list.id);
      if (result.success) {
        toast.success("Completed items deleted.");
        void router.refresh();
      } else {
        setItemsState(snapshot);
        setErrorText(result.error);
        setMessage("error");
        toast.error(result.error);
      }
    });
  };

  return (
    <div className="space-y-4">
      <Card className="rounded-3xl px-[1.125rem] py-4">
        <AddItemForm listId={list.id} listName={list.name} onOptimisticAdd={optimisticUpsertItem} />
        <div className="mt-1">
          {itemsState.length === 0 ? (
            <p className="py-3 text-muted-foreground">Nothing on this list yet.</p>
          ) : (
            <SharedListSortableItemList
              listId={list.id}
              items={itemsState}
              setItems={setItemsState}
              notesByItemId={notesState}
              onOptimisticUpsertItem={optimisticUpsertItem}
              onOptimisticRemoveItem={optimisticRemoveItem}
            />
          )}
        </div>
      </Card>

      {/* Fires once per shop, not once per item. That is the only version of
          this that survives the admin-weight objection. */}
      {completedCount > 0 && addSheet ? (
        <Card className="rounded-3xl bg-success-surface p-[1.125rem]">
          <h2 className="text-lg font-semibold">Done shopping?</h2>
          <p className="mt-1 leading-snug">
            Log what you spent and we&apos;ll clear the {completedCount} ticked item
            {completedCount === 1 ? "" : "s"}.
            {categoryName != null && categoryAvailable != null
              ? ` ${categoryName} has ${formatRand(categoryAvailable)} left.`
              : ""}
          </p>
          <Button
            onClick={() =>
              addSheet.open({
                categoryId: list.categoryId ?? undefined,
                note: `${list.name} shop`,
                onSaved: async () => {
                  await deleteCompletedListItems(list.id);
                  setItemsState((prev) => prev.filter((i) => !i.completed));
                  router.refresh();
                },
              })
            }
            className="mt-3 h-12 w-full"
          >
            Log the shop
          </Button>
        </Card>
      ) : null}

      {completedCount > 0 && (
        <section>
          <Button
            variant="outline"
            onClick={handleDeleteCompleted}
            disabled={isPending}
          >
            Delete all completed ({completedCount})
          </Button>
        </section>
      )}

      <HomeListChoice listId={list.id} home={home} />

      <section className="flex flex-wrap items-center gap-2">
        {editingName ? (
          <>
            <Input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="max-w-[240px]"
              aria-label="List name"
              placeholder="List name"
            />
            <Button size="sm" onClick={handleSaveName} disabled={isPending}>
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditName(list.name);
                setEditingName(false);
              }}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditingName(true)}
            >
              Edit name
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={handleDeleteList}
              disabled={isPending}
            >
              Delete list
            </Button>
          </>
        )}
      </section>

      {message === "saved" && (
        <p className="text-sm text-primary font-medium">Saved.</p>
      )}
      {message === "error" && errorText && (
        <p className="text-sm text-destructive">{errorText}</p>
      )}
    </div>
  );
}
