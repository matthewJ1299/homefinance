"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createListItem } from "@/lib/actions/shared-list.actions";
import type { SharedListItem } from "@/lib/repositories/interfaces/shared-list-item.repository";

/** "Milk x 2" or "2 x milk" sets the quantity; there is no second field to tab through. */
export function parseItem(text: string): { label: string; quantity: number } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = /^(.+?)\s+x\s*(\d{1,3})$/i.exec(trimmed) ?? null;
  if (match) return { label: match[1], quantity: Math.max(1, Number(match[2])) };
  const leading = /^(\d{1,3})\s*x\s+(.+)$/i.exec(trimmed);
  if (leading) return { label: leading[2], quantity: Math.max(1, Number(leading[1])) };
  return { label: trimmed, quantity: 1 };
}

export function AddItemForm({
  listId,
  listName,
  onOptimisticAdd,
}: {
  listId: number;
  listName: string;
  /** Shows the item at once and returns the undo. */
  onOptimisticAdd: (item: SharedListItem) => () => void;
}) {
  const router = useRouter();
  const inputId = useId();
  const [text, setText] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const item = parseItem(text);
    if (!item) return;
    // Cleared at once and never disabled: a shopping list is typed in bursts.
    setText("");
    const undo = onOptimisticAdd({
      id: -Date.now(),
      listId,
      ...item,
      completed: false,
      sortOrder: 0,
      createdAt: new Date().toISOString(),
    });
    const result = await createListItem(listId, item).catch(() => null);
    if (result?.success) {
      toast.success("Item added.");
      router.refresh();
      return;
    }
    undo();
    setText((current) => current || text);
    toast.error(result?.error ?? "That didn't save. Try again.");
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <label htmlFor={inputId} className="sr-only">
        Add an item to {listName}
      </label>
      <Input
        id={inputId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add an item"
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        className="h-12 rounded-2xl border-transparent px-4 sm:text-base"
      />
      {text.trim() ? (
        <Button type="submit" className="h-12 shrink-0 rounded-2xl">
          Add
        </Button>
      ) : null}
    </form>
  );
}
