export type ListVisibility = "shared" | "personal";

export interface SharedList {
  id: number;
  name: string;
  sortOrder: number;
  createdAt: string;
  visibility: ListVisibility;
  ownerUserId: number | null;
  /** Where a shop on this list is logged. Migration 0040. */
  categoryId: number | null;
}

export interface CreateSharedListInput {
  name: string;
  sortOrder?: number;
  /**
   * Defaults to `shared` for backward compatibility.
   * Personal lists are only visible to the owning user.
   */
  visibility?: ListVisibility;
}

export interface UpdateSharedListInput {
  name?: string;
  sortOrder?: number;
  categoryId?: number | null;
}

export interface ISharedListRepository {
  /**
   * When `visibility` is omitted, returns all lists the current user can access:
   * - all `shared` lists
   * - the user's own `personal` lists
   */
  findAll(options?: { visibility?: ListVisibility }): Promise<SharedList[]>;
  /** The list on the current user's Home: the one they chose, else the oldest they can see. */
  findForHome(): Promise<SharedList | null>;
  /** Puts a list on the current user's Home. Does nothing for a list they cannot see. */
  setForHome(id: number): Promise<void>;
  findById(id: number): Promise<SharedList | null>;
  create(data: CreateSharedListInput): Promise<{ id: number }>;
  update(id: number, data: UpdateSharedListInput): Promise<void>;
  delete(id: number): Promise<void>;
}
