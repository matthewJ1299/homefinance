import { all, get, run, lastInsertId } from "@/lib/db";
import { NOTE_LINKED_TYPE_SHARED_LIST_ITEM } from "@/lib/types/note-linked-types";
import type { SharedListItem } from "../interfaces/shared-list-item.repository";
import type {
  ISharedListItemRepository,
  CreateSharedListItemInput,
  UpdateSharedListItemInput,
} from "../interfaces/shared-list-item.repository";
import { visibleLists } from "./list-visibility";
import { NoteRepository } from "./note.repository";

const noteRepo = new NoteRepository();

const SELECT_FIELDS = `
  SELECT i.id, i.list_id AS "listId", i.label, i.quantity, i.completed, i.sort_order AS "sortOrder", i.created_at AS "createdAt"
  FROM shared_list_items i
  INNER JOIN shared_lists sl ON i.list_id = sl.id
`;

interface SharedListItemRow {
  id: number;
  listId: number;
  label: string;
  quantity: number;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
}

function toSharedListItem(r: SharedListItemRow): SharedListItem {
  return {
    id: r.id,
    listId: r.listId,
    label: r.label,
    quantity: r.quantity,
    completed: r.completed,
    sortOrder: r.sortOrder,
    createdAt: r.createdAt,
  };
}

export class SharedListItemRepository implements ISharedListItemRepository {
  async findByListId(listId: number): Promise<SharedListItem[]> {
    const lists = visibleLists("sl");
    const rows = await all<SharedListItemRow>(
      `${SELECT_FIELDS} WHERE ${lists.sql} AND i.list_id = ? ORDER BY i.completed ASC, i.sort_order ASC, i.id ASC`,
      [...lists.params, listId]
    );
    return rows.map(toSharedListItem);
  }

  async countOpenItemsByListIds(listIds: number[]): Promise<Map<number, number>> {
    const lists = visibleLists("sl");
    const map = new Map<number, number>();
    if (listIds.length === 0) return map;
    for (const id of listIds) map.set(id, 0);
    const placeholders = listIds.map(() => "?").join(",");
    const rows = await all<{ listId: number; count: number }>(
      `SELECT i.list_id AS "listId", COUNT(*)::int AS count
       FROM shared_list_items i
       INNER JOIN shared_lists sl ON i.list_id = sl.id
       WHERE ${lists.sql} AND i.completed = false AND i.list_id IN (${placeholders})
       GROUP BY i.list_id`,
      [...lists.params, ...listIds]
    );
    for (const row of rows) {
      map.set(row.listId, row.count);
    }
    return map;
  }

  async findById(id: number): Promise<SharedListItem | null> {
    const lists = visibleLists("sl");
    const row = await get<SharedListItemRow>(
      `${SELECT_FIELDS} WHERE ${lists.sql} AND i.id = ?`,
      [...lists.params, id]
    );
    return row ? toSharedListItem(row) : null;
  }

  async create(data: CreateSharedListItemInput): Promise<{ id: number }> {
    const lists = visibleLists("sl");
    const listOk = await get<{ id: number }>(
      `SELECT sl.id FROM shared_lists sl WHERE sl.id = ? AND ${lists.sql} LIMIT 1`,
      [data.listId, ...lists.params]
    );
    if (!listOk) {
      throw new Error("List not found for this household");
    }
    const sortOrder =
      data.sortOrder ??
      (await this.getNextSortOrderForList(data.listId));
    await run(
      `INSERT INTO shared_list_items (list_id, label, quantity, sort_order) VALUES (?, ?, ?, ?)`,
      [data.listId, data.label, data.quantity ?? 1, sortOrder]
    );
    return { id: await lastInsertId() };
  }

  private async getNextSortOrderForList(listId: number): Promise<number> {
    const lists = visibleLists("sl");
    const row = await get<{ max: number | null }>(
      `SELECT MAX(i.sort_order) AS max
       FROM shared_list_items i
       INNER JOIN shared_lists sl ON i.list_id = sl.id
       WHERE ${lists.sql} AND i.list_id = ?`,
      [...lists.params, listId]
    );
    return (row?.max ?? 0) + 1;
  }

  async update(id: number, data: UpdateSharedListItemInput): Promise<void> {
    const lists = visibleLists("sl");
    if (data.completed === true) {
      const item = await get<SharedListItemRow>(
        `SELECT i.list_id AS "listId"
         FROM shared_list_items i
         INNER JOIN shared_lists sl ON i.list_id = sl.id
         WHERE ${lists.sql} AND i.id = ?`,
        [...lists.params, id]
      );
      if (item) {
        const nextOrder = await this.getNextSortOrderForList(item.listId);
        await run(
          `UPDATE shared_list_items SET completed = true, sort_order = ?
           WHERE id = ? AND list_id IN (SELECT sl.id FROM shared_lists sl WHERE ${lists.sql})`,
          [nextOrder, id, ...lists.params]
        );
        return;
      }
    }

    const updates: string[] = [];
    const params: (string | number | boolean)[] = [];
    if (data.label != null) {
      updates.push("label = ?");
      params.push(data.label);
    }
    if (data.quantity !== undefined) {
      updates.push("quantity = ?");
      params.push(data.quantity);
    }
    if (data.completed !== undefined) {
      updates.push("completed = ?");
      params.push(data.completed);
    }
    if (data.sortOrder !== undefined) {
      updates.push("sort_order = ?");
      params.push(data.sortOrder);
    }
    if (updates.length === 0) return;
    params.push(id, ...lists.params);
    await run(
      `UPDATE shared_list_items SET ${updates.join(", ")}
       WHERE id = ? AND list_id IN (SELECT sl.id FROM shared_lists sl WHERE ${lists.sql})`,
      params
    );
  }

  async delete(id: number): Promise<void> {
    if (!(await this.findById(id))) return;
    const lists = visibleLists("sl");
    await noteRepo.deleteAllForLinkedTarget(NOTE_LINKED_TYPE_SHARED_LIST_ITEM, id);
    await run(
      `DELETE FROM shared_list_items WHERE id = ? AND list_id IN (SELECT sl.id FROM shared_lists sl WHERE ${lists.sql})`,
      [id, ...lists.params]
    );
  }

  async deleteCompletedByListId(listId: number): Promise<void> {
    const lists = visibleLists("sl");
    const completedRows = await all<{ id: number }>(
      `SELECT i.id FROM shared_list_items i
       INNER JOIN shared_lists sl ON i.list_id = sl.id
       WHERE ${lists.sql} AND i.list_id = ? AND i.completed = true`,
      [...lists.params, listId]
    );
    await noteRepo.deleteAllForLinkedTargets(
      NOTE_LINKED_TYPE_SHARED_LIST_ITEM,
      completedRows.map((r) => r.id)
    );
    await run(
      `DELETE FROM shared_list_items WHERE list_id = ? AND completed = true
       AND list_id IN (SELECT sl.id FROM shared_lists sl WHERE ${lists.sql})`,
      [listId, ...lists.params]
    );
  }
}
