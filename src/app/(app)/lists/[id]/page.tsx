import { auth } from "@/lib/auth";
import {
  getSharedListRepository,
  getSharedListItemRepository,
} from "@/lib/repositories";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ListArt } from "@/components/illustrations";
import { listPictureFor } from "@/lib/illustrations/match";
import { ListDetail } from "@/components/shared-lists/list-detail";
import { ListSwitcher } from "@/components/shared-lists/list-switcher";
import { notesByItemIdForUser } from "@/lib/shared-lists/load-item-notes";
import { BudgetService } from "@/lib/services/budget.service";
import { getDefaultBudgetMonthForUser } from "@/lib/utils/budget-month-for-user";

interface ListPageProps {
  params: Promise<{ id: string }>;
}

export default async function ListDetailPage({ params }: ListPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = Number(session.user.id);
  const id = Number((await params).id);
  if (Number.isNaN(id)) notFound();
  const listRepo = getSharedListRepository();
  const itemRepo = getSharedListItemRepository();
  const [list, items] = await Promise.all([
    listRepo.findById(id),
    itemRepo.findByListId(id),
  ]);
  if (!list) notFound();
  const notesByItemId = await notesByItemIdForUser(userId, items);
  const [lists, homeList] = await Promise.all([
    listRepo.findAll({ visibility: list.visibility }),
    listRepo.findForHome(),
  ]);

  // What's left in the list's category, so "Done shopping?" can say it.
  let categoryName: string | null = null;
  let categoryAvailable: number | null = null;
  if (list.categoryId != null) {
    const month = await getDefaultBudgetMonthForUser(userId);
    const overview = await new BudgetService().getOverview(month, userId);
    const row = overview.categories.find((c) => c.categoryId === list.categoryId);
    if (row) {
      categoryName = row.categoryName;
      categoryAvailable = row.available;
    }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-3 pt-1">
      <div className="flex items-center gap-2">
        <Link
          href={`/lists?scope=${list.visibility}`}
          aria-label="All lists"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-[2rem] font-semibold leading-9 tracking-tight">
          {list.name}
        </h1>
        <ListArt picture={listPictureFor(list.name)} className="h-14 w-14" />
      </div>
      <ListSwitcher lists={lists} currentList={list} />
      <ListDetail
        list={list}
        items={items}
        notesByItemId={notesByItemId}
        homeListId={homeList?.id ?? null}
        categoryName={categoryName}
        categoryAvailable={categoryAvailable}
      />
    </div>
  );
}
