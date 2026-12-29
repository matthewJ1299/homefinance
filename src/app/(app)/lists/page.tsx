import { auth } from "@/lib/auth";
import {
  getSharedListRepository,
  getSharedListItemRepository,
} from "@/lib/repositories";
import { redirect } from "next/navigation";
import type { ListVisibility } from "@/lib/repositories/interfaces/shared-list.repository";
import type { SharedListItem } from "@/lib/repositories/interfaces/shared-list-item.repository";
import { ListArt } from "@/components/illustrations";
import { NewListButton } from "@/components/shared-lists/new-list-button";
import { ScopeTabs } from "@/components/shared-lists/scope-tabs";
import { Card } from "@/components/ui/card";
import { MyListsOverview } from "@/components/shared-lists/my-lists-overview";
import { notesByItemIdForUser } from "@/lib/shared-lists/load-item-notes";

function parseScope(raw: unknown): ListVisibility {
  if (raw === "personal") return "personal";
  return "shared";
}

export default async function ListsPage({
  searchParams,
}: {
  searchParams?: Promise<{ scope?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = Number(session.user.id);
  const repo = getSharedListRepository();
  const itemRepo = getSharedListItemRepository();

  const resolved = await searchParams;
  const scope = parseScope(resolved?.scope);
  const lists = await repo.findAll({ visibility: scope });

  if (lists.length === 0) {
    return (
      <div className="space-y-4 px-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[2rem] font-semibold leading-9 tracking-tight">Lists</h1>
          <div className="flex flex-wrap items-center gap-2">
            <ScopeTabs scope={scope} />
            <NewListButton scope={scope} />
          </div>
        </div>
        <Card className="flex items-center gap-4 rounded-3xl p-5">
          <ListArt picture="groceries" className="h-16 w-16" />
          <p className="text-muted-foreground">
            {scope === "shared"
              ? "No shared lists yet. Make one for the shopping and everyone in the house can add to it."
              : "No personal lists yet. Only you can see what you put here."}
          </p>
        </Card>
      </div>
    );
  }

  const itemsByListId: Record<number, SharedListItem[]> = {};
  await Promise.all(
    lists.map(async (list) => {
      itemsByListId[list.id] = await itemRepo.findByListId(list.id);
    })
  );
  const [notesByItemId, homeList] = await Promise.all([
    notesByItemIdForUser(userId, Object.values(itemsByListId).flat()),
    repo.findForHome(),
  ]);

  return (
    <div className="space-y-4 px-3 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[2rem] font-semibold leading-9 tracking-tight">Lists</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ScopeTabs scope={scope} />
          <NewListButton scope={scope} />
        </div>
      </div>
      {/* Keyed so switching scope opens that scope's own first list. */}
      <MyListsOverview
        key={scope}
        lists={lists}
        itemsByListId={itemsByListId}
        notesByItemId={notesByItemId}
        homeListId={homeList?.id ?? null}
      />
    </div>
  );
}
