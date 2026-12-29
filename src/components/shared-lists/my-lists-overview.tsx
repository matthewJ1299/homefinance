"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import type { SharedList } from "@/lib/repositories/interfaces/shared-list.repository";
import type { SharedListItem } from "@/lib/repositories/interfaces/shared-list-item.repository";
import type { Note } from "@/lib/types/note";
import { ChevronDown } from "lucide-react";
import { ListArt } from "@/components/illustrations";
import { Card } from "@/components/ui/card";
import { listPictureFor } from "@/lib/illustrations/match";
import { cn } from "@/lib/utils";
import { AddItemForm } from "./add-item-form";
import { HomeListChoice, useHomeList } from "./home-list-choice";
import { SharedListItemRow } from "./shared-list-item-row";
import { usePropSyncedState } from "@/hooks/use-prop-synced-state";

const NO_NOTES: Note[] = [];

export function MyListsOverview({
  lists,
  itemsByListId,
  notesByItemId,
  homeListId,
}: {
  lists: SharedList[];
  itemsByListId: Record<number, SharedListItem[]>;
  notesByItemId: Record<number, Note[]>;
  homeListId: number | null;
}) {
  const home = useHomeList(homeListId);
  const [itemsState, setItemsState] = usePropSyncedState(itemsByListId);
  const [notesState] = usePropSyncedState(notesByItemId);

  const sortedLists = useMemo(
    () => [...lists].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [lists]
  );

  // The first list starts open; the rest are one tap away.
  const [openIds, setOpenIds] = useState(() => new Set(sortedLists.slice(0, 1).map((l) => l.id)));
  const toggle = (id: number) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const optimisticUpsertItem = useCallback(
    (next: SharedListItem) => {
      const snapshot = itemsState;
      setItemsState((prev) => {
        const listItems = prev[next.listId] ?? [];
        const idx = listItems.findIndex((i) => i.id === next.id);
        const nextList =
          idx >= 0
            ? listItems.map((i) => (i.id === next.id ? next : i))
            : [next, ...listItems];
        return { ...prev, [next.listId]: nextList };
      });
      return () => setItemsState(snapshot);
    },
    [itemsState, setItemsState]
  );

  const optimisticRemoveItem = useCallback(
    (item: SharedListItem) => {
      const snapshot = itemsState;
      setItemsState((prev) => {
        const listItems = prev[item.listId] ?? [];
        return { ...prev, [item.listId]: listItems.filter((i) => i.id !== item.id) };
      });
      return () => setItemsState(snapshot);
    },
    [itemsState, setItemsState]
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
      {sortedLists.map((list) => {
        const items = itemsState[list.id] ?? [];
        return (
          <ListCard
            key={list.id}
            list={list}
            items={items}
            notes={notesState}
            home={home}
            open={openIds.has(list.id)}
            onToggle={() => toggle(list.id)}
            onUpsert={optimisticUpsertItem}
            onRemove={optimisticRemoveItem}
          />
        );
      })}
    </div>
  );
}

function ListCard({
  list,
  items,
  notes,
  home,
  open,
  onToggle,
  onUpsert,
  onRemove,
}: {
  list: SharedList;
  items: SharedListItem[];
  notes: Record<number, Note[]>;
  home: ReturnType<typeof useHomeList>;
  open: boolean;
  onToggle: () => void;
  onUpsert: (item: SharedListItem) => () => void;
  onRemove: (item: SharedListItem) => () => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const todo = items.filter((i) => !i.completed);
  const done = items.filter((i) => i.completed);
  const row = (item: SharedListItem) => (
    <SharedListItemRow
      key={item.id}
      item={item}
      notes={notes[item.id] ?? NO_NOTES}
      onOptimisticUpsertItem={onUpsert}
      onOptimisticRemoveItem={onRemove}
    />
  );

  return (
    <Card className="rounded-3xl px-[1.125rem] py-2.5">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ListArt picture={listPictureFor(list.name)} className="h-12 w-12" />
          <span className="min-w-0 flex-1 truncate text-[1.375rem] font-semibold tracking-tight">
            {list.name}
          </span>
          <span className="shrink-0 font-sans text-[0.95rem] font-semibold text-primary">
            {todo.length > 0 ? `${todo.length} left` : done.length > 0 ? "All done" : "Empty"}
          </span>
          <ChevronDown
            className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </h2>
      {open ? (
        <div className="pt-2">
          <AddItemForm listId={list.id} listName={list.name} onOptimisticAdd={onUpsert} />
          <ul className="mt-1 divide-y">{todo.map(row)}</ul>
          {done.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setShowDone((v) => !v)}
                aria-expanded={showDone}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between border-t text-[0.95rem] text-muted-foreground"
              >
                {done.length} done
                <ChevronDown
                  className={cn("h-5 w-5 transition-transform", showDone && "rotate-180")}
                  aria-hidden
                />
              </button>
              {showDone ? <ul className="divide-y">{done.map(row)}</ul> : null}
            </>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-x-4 border-t">
            <Link
              href={`/lists/${list.id}`}
              className="flex min-h-11 items-center text-[0.95rem] font-semibold text-primary"
            >
              Open list
            </Link>
            <HomeListChoice listId={list.id} home={home} />
          </div>
        </div>
      ) : null}
    </Card>
  );
}
