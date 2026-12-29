# Lists feature

## Overview

Shared and personal todo-style lists with label and quantity per item. Items can be completed, incremented/decremented, deleted, or **reordered** (grip handle on the left; persisted `sort_order`). Open items and completed items each have their own order; completed rows stay grouped below open rows.

**Related**: The **Add** hub (`/add`) includes **New task**, which opens the shared `AddListItemDialog` (shared vs personal scope, list picker, label, quantity).

## Navigation and pages

- **`/lists`**: **My lists** overview for the current scope (`?scope=shared` default, or `personal`). One card per list with how many items are left. The first is open; the rest expand. Open cards have an add field, items to tick, and **Open list** linking to `/lists/[id]`. **New list** creates one in the current scope.
- **`/lists/[id]`**: Single-list management: rename/delete list, add items, full item rows with quantity, **drag-to-reorder** (same pattern as Manage categories), and delete, **Delete all completed**.
- **Settings > Lists**: After creating lists, **List items** offers a list dropdown and the same add/remove/complete/quantity/reorder/clear-completed flows as the list detail page (`SharedListItemsManage`).

The add field reads a quantity from the text: "Milk x 2" and "2 x milk" both add two (`parseItem` in `add-item-form.tsx`).

## The list on Home

Each person chooses their own with **Show on Home**, on `/lists` (in an open card) or `/lists/[id]`. It is `users.home_list_id`. With nothing chosen, or once the chosen list is deleted, Home shows the oldest list they can see. The list stays on Home when everything on it is ticked off.

## Data and actions

- Repositories: `ISharedListRepository`, `ISharedListItemRepository`. Every query goes through `visibleLists` (`sql/list-visibility.ts`), so someone else's personal list and its items are out of reach even by id.
- **Optional notes per item**: Shown on **My lists**, **`/lists/[id]`**, and **Settings > Lists > List items** as a **single-line** subtitle under the label (ellipsized). Tap the label row (chevron) to expand a **read-only** note preview (scroll-capped height); **tap the preview** to open the textarea, **Save note** / **Cancel** (`setListItemNote` replaces your notes when saved). Paste `http(s)` or `www.` URLs; they are clickable in the preview (new tab), not in the subtitle, where a tap opens the row. Backed by `notes` rows (`NOTE_LINKED_TYPE_SHARED_LIST_ITEM`, `linked_id` = item id). Deleting a list, item, or completed items removes linked notes via repositories.
- Server actions: `shared-list.actions` (create/update/delete list, create/update/delete items, **reorder items** (`reorderListItems`), delete completed).

## UI components

- `MyListsOverview` – client; the cards on `/lists`.
- `ScopeTabs`, `NewListButton`, `ListSwitcher` – shared or personal, create, and jump between lists.
- `AddItemForm` – the one-line add field, optimistic, stays ready for the next item.
- `SharedListItemRow` – optional `dateLabel` and `listId` (chevron to detail) for the overview; detail page uses rows without `listId`. Sortable wiring: `SortableSharedListItemRow` + `SharedListSortableItemList` (`@dnd-kit` + `reorderListItems`).
- `SharedListsManage` / `ListPicker` – Settings: create/delete lists by scope.
- `SharedListItemsManage` – Settings: pick a list and manage its rows (reuses `SharedListItemRow` and list server actions).
- `AddListItemDialog` – shared modal for adding an item (used by Add hub and `QuickAddTrigger` / `QuickAddFab` if enabled elsewhere). On success it calls `onSuccess({ listId })` so the host can navigate (e.g. to `/lists/[id]`).
