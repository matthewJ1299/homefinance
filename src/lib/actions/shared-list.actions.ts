"use server";

import { readableError } from "@/lib/utils/readable-error";
import { firstIssue } from "@/lib/validators/first-issue";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { authedAction } from "./_shared/authed-action";
import { setRequestContextFromSession } from "@/lib/auth/set-session-request-context";
import {
  getSharedListRepository,
  getSharedListItemRepository,
  getNoteRepository,
} from "@/lib/repositories";
import { NOTE_LINKED_TYPE_SHARED_LIST_ITEM } from "@/lib/types/note-linked-types";
import { listItemNoteBodySchema } from "@/lib/validators/list-item-note.schema";
import {
  createSharedListSchema,
  updateSharedListSchema,
} from "@/lib/validators/shared-list.schema";
import type { ListVisibility } from "@/lib/repositories/interfaces/shared-list.repository";
import {
  createSharedListItemSchema,
  updateSharedListItemSchema,
} from "@/lib/validators/shared-list-item.schema";

export type SharedListActionResult =
  | { success: true; id?: number }
  | { success: false; error: string };

export async function createList(formData: {
  name: string;
  sortOrder?: number;
  visibility?: ListVisibility;
}): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const parsed = createSharedListSchema.safeParse(formData);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const repo = getSharedListRepository();
  try {
    const list = await repo.create(parsed.data);
    revalidatePath("/lists");
    return { success: true, id: list.id };
  } catch (e) {
    const message = readableError(e, "Failed to create list. Try again.");
    return { success: false, error: message };
  }
}

export async function updateList(
  id: number,
  formData: { name?: string; sortOrder?: number }
): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const parsed = updateSharedListSchema.safeParse(formData);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const updates = parsed.data;
  if (!updates || Object.keys(updates).length === 0) return { success: true };
  const repo = getSharedListRepository();
  const exists = await repo.findById(id);
  if (!exists) return { success: false, error: "List not found" };
  try {
    await repo.update(id, updates);
    revalidatePath("/lists");
    revalidatePath(`/lists/${id}`);
    return { success: true };
  } catch (e) {
    const message = readableError(e, "Failed to update list. Try again.");
    return { success: false, error: message };
  }
}

/** Puts a list on the signed-in person's Home. Nobody else's changes. */
export async function setHomeList(id: number): Promise<SharedListActionResult> {
  return authedAction<SharedListActionResult>(async () => {
    const repo = getSharedListRepository();
    if (!Number.isInteger(id) || !(await repo.findById(id))) {
      return { success: false, error: "List not found" };
    }
    await repo.setForHome(id);
    revalidatePath("/dashboard");
    revalidatePath("/lists");
    revalidatePath(`/lists/${id}`);
    return { success: true };
  });
}

export async function deleteList(id: number): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const repo = getSharedListRepository();
  const exists = await repo.findById(id);
  if (!exists) return { success: false, error: "List not found" };
  try {
    await repo.delete(id);
    revalidatePath("/lists");
    revalidatePath(`/lists/${id}`);
    return { success: true };
  } catch (e) {
    const message = readableError(e, "Failed to delete list. Try again.");
    return { success: false, error: message };
  }
}

export async function createListItem(
  listId: number,
  formData: { label: string; quantity?: number }
): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const parsed = createSharedListItemSchema.safeParse({ ...formData, listId });
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const listRepo = getSharedListRepository();
  const exists = await listRepo.findById(listId);
  if (!exists) return { success: false, error: "List not found" };
  const itemRepo = getSharedListItemRepository();
  try {
    const item = await itemRepo.create(parsed.data);
    revalidatePath("/lists");
    revalidatePath(`/lists/${listId}`);
    try {
      const { NotificationService, isNotificationConfigured } = await import(
        "@/lib/services/notification.service"
      );
      if (exists.visibility === "shared" && isNotificationConfigured()) {
        const notificationService = new NotificationService();
        const userName = session.user.name ?? "Someone";
        const listName = exists.name;
        const label = parsed.data.label ?? "an item";
        await notificationService.sendToAllExcept(Number(session.user.id), {
          title: "HomeFinance",
          body: `${userName} added "${label}" to ${listName}`,
          url: "/lists",
          // In-app only for beta: a list item is a row on Home's needs-you
          // stream, not a lock-screen interruption.
          kind: "in_app_only",
        });
      }
    } catch {
      // Notification failure must not affect the primary operation
    }
    return { success: true, id: item.id };
  } catch (e) {
    const message = readableError(e, "Failed to add item. Try again.");
    return { success: false, error: message };
  }
}

export async function updateListItem(
  id: number,
  formData: { label?: string; quantity?: number; completed?: boolean }
): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const parsed = updateSharedListItemSchema.safeParse(formData);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const updates = parsed.data;
  if (!updates || Object.keys(updates).length === 0) return { success: true };
  const itemRepo = getSharedListItemRepository();
  const existing = await itemRepo.findById(id);
  if (!existing) return { success: false, error: "Item not found" };
  try {
    await itemRepo.update(id, updates);
    revalidatePath(`/lists/${existing.listId}`);
    revalidatePath("/lists");
    return { success: true };
  } catch (e) {
    const message = readableError(e, "Failed to update item. Try again.");
    return { success: false, error: message };
  }
}

export async function deleteListItem(id: number): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const itemRepo = getSharedListItemRepository();
  const existing = await itemRepo.findById(id);
  if (!existing) return { success: false, error: "Item not found" };
  try {
    await itemRepo.delete(id);
    revalidatePath(`/lists/${existing.listId}`);
    revalidatePath("/lists");
    return { success: true };
  } catch (e) {
    const message = readableError(e, "Failed to delete item. Try again.");
    return { success: false, error: message };
  }
}

/**
 * Persist item order after drag-and-drop within the incomplete or completed section.
 * `orderedItemIds` must list every item in that section for this list, in the new order.
 */
export async function reorderListItems(
  listId: number,
  orderedItemIds: number[],
  completedSection: boolean
): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  if (orderedItemIds.length === 0) return { success: true };
  const listRepo = getSharedListRepository();
  const list = await listRepo.findById(listId);
  if (!list) return { success: false, error: "List not found" };
  const itemRepo = getSharedListItemRepository();
  const allItems = await itemRepo.findByListId(listId);
  const sectionItems = allItems.filter((i) => i.completed === completedSection);
  const sectionIdSet = new Set(sectionItems.map((i) => i.id));
  if (orderedItemIds.length !== sectionItems.length) {
    return { success: false, error: "Invalid item order" };
  }
  const seen = new Set<number>();
  for (const id of orderedItemIds) {
    if (!sectionIdSet.has(id) || seen.has(id)) {
      return { success: false, error: "Invalid item order" };
    }
    seen.add(id);
  }
  try {
    for (let i = 0; i < orderedItemIds.length; i++) {
      await itemRepo.update(orderedItemIds[i]!, { sortOrder: i });
    }
    revalidatePath("/lists");
    revalidatePath(`/lists/${listId}`);
    return { success: true };
  } catch (e) {
    const message =
      readableError(e, "Failed to reorder list items. Try again.");
    return { success: false, error: message };
  }
}

export async function setListItemNote(
  itemId: number,
  body: string
): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  const userId = Number(session.user.id);
  setRequestContextFromSession(session);
  const parsed = listItemNoteBodySchema.safeParse(body);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const itemRepo = getSharedListItemRepository();
  const existing = await itemRepo.findById(itemId);
  if (!existing) return { success: false, error: "Item not found" };
  const listRepo = getSharedListRepository();
  const list = await listRepo.findById(existing.listId);
  if (!list) return { success: false, error: "List not found" };
  const noteRepo = getNoteRepository();
  const trimmed = parsed.data.trim();
  try {
    await noteRepo.deleteAllForOwnerAndTarget(
      userId,
      NOTE_LINKED_TYPE_SHARED_LIST_ITEM,
      itemId
    );
    if (trimmed.length > 0) {
      await noteRepo.create(userId, {
        linkedType: NOTE_LINKED_TYPE_SHARED_LIST_ITEM,
        linkedId: itemId,
        body: trimmed,
      });
    }
    revalidatePath("/lists");
    revalidatePath(`/lists/${existing.listId}`);
    revalidatePath("/settings");
    return { success: true };
  } catch (e) {
    const message = readableError(e, "Failed to save note. Try again.");
    return { success: false, error: message };
  }
}

export async function deleteCompletedListItems(
  listId: number
): Promise<SharedListActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  setRequestContextFromSession(session);
  const listRepo = getSharedListRepository();
  const exists = await listRepo.findById(listId);
  if (!exists) return { success: false, error: "List not found" };
  const itemRepo = getSharedListItemRepository();
  try {
    await itemRepo.deleteCompletedByListId(listId);
    revalidatePath("/lists");
    revalidatePath(`/lists/${listId}`);
    return { success: true };
  } catch (e) {
    const message =
      readableError(e, "Failed to delete completed items. Try again.");
    return { success: false, error: message };
  }
}
