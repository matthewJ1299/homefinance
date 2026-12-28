"use client";

import {
  useEffect,
  useMemo,
  useState,
  useTransition,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateListItem, deleteListItem, setListItemNote } from "@/lib/actions/shared-list.actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TickBox } from "@/components/ui/tick-box";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { SharedListItem } from "@/lib/repositories/interfaces/shared-list-item.repository";
import type { Note } from "@/lib/types/note";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { LinkifiedText } from "./linkified-text";

const SUBTITLE_MAX_CHARS = 96;

function combineNoteBodies(notes: Note[]): string {
  return notes
    .map((n) => n.body)
    .join("\n\n")
    .trim();
}

function truncateSubtitle(text: string, maxChars: number): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxChars) return singleLine;
  return `${singleLine.slice(0, Math.max(0, maxChars - 1))}\u2026`;
}

interface SharedListItemRowProps {
  item: SharedListItem;
  /** Current user's notes for this item (from `notesByItemId`). */
  notes?: Note[];
  /** When set, the open row links to the list's own page. */
  listId?: number;
  onOptimisticUpsertItem?: (next: SharedListItem) => () => void;
  onOptimisticRemoveItem?: (item: SharedListItem) => () => void;
  /** Optional drag handle / decorator rendered before the complete control (e.g. sortable grip). */
  leadingControl?: ReactNode;
  /** Attach sortable ref to the outer row. */
  rowRef?: Ref<HTMLLIElement>;
  rowStyle?: CSSProperties;
  rowExtraClassName?: string;
}

export function SharedListItemRow({
  item,
  notes: notesProp,
  listId,
  onOptimisticUpsertItem,
  onOptimisticRemoveItem,
  leadingControl,
  rowRef,
  rowStyle,
  rowExtraClassName,
}: SharedListItemRowProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notePending, startNoteTransition] = useTransition();
  const [expanded, setExpanded] = useState(false);
  /** Textarea is shown only after tapping the read-only note preview (fixes tall mobile layout). */
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const isTemp = item.id < 0;

  const combinedNoteText = useMemo(
    () => combineNoteBodies(notesProp ?? []),
    [notesProp]
  );
  const subtitle =
    combinedNoteText.length > 0
      ? truncateSubtitle(combinedNoteText, SUBTITLE_MAX_CHARS)
      : null;

  const [draft, setDraft] = useState(combinedNoteText);
  useEffect(() => {
    setDraft(combinedNoteText);
  }, [combinedNoteText]);

  useEffect(() => {
    if (!expanded) setShowNoteEditor(false);
  }, [expanded]);

  const handleToggleComplete = () => {
    startTransition(async () => {
      if (isTemp) return;
      const rollback = onOptimisticUpsertItem?.({ ...item, completed: !item.completed });
      const result = await updateListItem(item.id, { completed: !item.completed });
      if (result.success) {
        toast.success("Item updated.");
        void router.refresh();
      } else {
        rollback?.();
        toast.error(result.error);
      }
    });
  };

  const handleQuantityChange = (delta: number) => {
    const next = item.quantity + delta;
    if (next < 1) return;
    startTransition(async () => {
      if (isTemp) return;
      const rollback = onOptimisticUpsertItem?.({ ...item, quantity: next });
      const result = await updateListItem(item.id, { quantity: next });
      if (result.success) {
        toast.success("Item updated.");
        void router.refresh();
      } else {
        rollback?.();
        toast.error(result.error);
      }
    });
  };

  const handleDelete = () => {
    if (!confirm(`Delete "${item.label}"?`)) return;
    startTransition(async () => {
      if (isTemp) return;
      const rollback = onOptimisticRemoveItem?.(item);
      const result = await deleteListItem(item.id);
      if (result.success) {
        toast.success("Item deleted.");
        void router.refresh();
      } else {
        rollback?.();
        toast.error(result.error);
      }
    });
  };

  const handleSaveNote = () => {
    if (isTemp) return;
    startNoteTransition(async () => {
      const result = await setListItemNote(item.id, draft);
      if (result.success) {
        toast.success("Note saved.");
        setShowNoteEditor(false);
        void router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleCancelNoteEdit = () => {
    setDraft(combinedNoteText);
    setShowNoteEditor(false);
  };

  return (
    <li ref={rowRef} style={rowStyle} className={cn("bg-card", rowExtraClassName)}>
      <div className="flex min-h-[3.25rem] items-center gap-3">
        {leadingControl}
        <TickBox
          checked={item.completed}
          onChange={handleToggleComplete}
          disabled={isPending || isTemp}
          aria-label={`${item.label}, done`}
        />
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          disabled={isTemp}
          className="flex min-h-[3.25rem] min-w-0 flex-1 cursor-pointer touch-manipulation items-center gap-3 rounded-lg py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
          aria-expanded={expanded}
        >
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block text-[1.0625rem] leading-snug [overflow-wrap:anywhere]",
                item.completed && "text-muted-foreground line-through"
              )}
            >
              {item.label}
            </span>
            {subtitle ? (
              <span className="block truncate text-sm text-muted-foreground">{subtitle}</span>
            ) : null}
          </span>
          {item.quantity > 1 ? (
            <span className="shrink-0 text-[0.95rem] font-semibold tabular-nums text-muted-foreground">
              x {item.quantity}
            </span>
          ) : null}
        </button>
      </div>

      {expanded && !isTemp ? (
        <div className="mb-3 space-y-3 rounded-2xl bg-background p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="h-11 w-11"
                onClick={() => handleQuantityChange(-1)}
                disabled={isPending || item.quantity <= 1}
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="min-w-9 text-center font-semibold tabular-nums" aria-label="Quantity">
                {item.quantity}
              </span>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="h-11 w-11"
                onClick={() => handleQuantityChange(1)}
                disabled={isPending}
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="h-11 gap-1.5 text-destructive"
              onClick={handleDelete}
              disabled={isPending}
              aria-label="Delete item"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete
            </Button>
          </div>
          {showNoteEditor ? (
            <div className="space-y-2">
              <Label htmlFor={`list-item-note-${item.id}`} className="text-xs">
                Edit your note
              </Label>
              <textarea
                id={`list-item-note-${item.id}`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={4}
                disabled={notePending}
                placeholder="Optional detail for this item..."
                className={cn(
                  "flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background whitespace-pre-wrap",
                  "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  "disabled:cursor-not-allowed disabled:opacity-50"
                )}
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={handleSaveNote} disabled={notePending}>
                  {notePending ? "Saving…" : "Save note"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleCancelNoteEdit}
                  disabled={notePending}
                >
                  Cancel
                </Button>
              </div>
              <p className="text-[0.6875rem] text-muted-foreground">
                Saving replaces your previous note on this item. Others do not see your note. Links starting
                with http:// or www. open in a new tab from the preview when not editing.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div
                tabIndex={0}
                className={cn(
                  "w-full max-h-[min(12.5rem,38vh)] min-h-11 overflow-y-auto overscroll-contain rounded-xl bg-card",
                  "p-2.5 text-sm text-left text-foreground whitespace-pre-wrap break-words",
                  "cursor-pointer transition-colors hover:bg-muted/40",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                )}
                onClick={() => setShowNoteEditor(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setShowNoteEditor(true);
                  }
                }}
              >
                {draft.trim().length > 0 ? (
                  <LinkifiedText text={draft} />
                ) : (
                  <span className="text-muted-foreground">Tap to add a note…</span>
                )}
              </div>
            </div>
          )}
          {listId != null ? (
            <Link href={`/lists/${listId}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
              Open list
            </Link>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
