"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListArt } from "@/components/illustrations";
import { TickBox } from "@/components/ui/tick-box";
import { Card } from "@/components/ui/card";
import { usePropSyncedState } from "@/hooks/use-prop-synced-state";
import { updateListItem } from "@/lib/actions/shared-list.actions";
import { listPictureFor } from "@/lib/illustrations/match";

export interface HomeList {
  id: number;
  name: string;
  openCount: number;
  items: { id: number; label: string; quantity: number }[];
}

/** The list chosen for Home, with its first few items ready to tick off without leaving Home. */
export function HomeListCard({ list }: { list: HomeList }) {
  const router = useRouter();
  const [items, setItems] = usePropSyncedState(list.items);
  const [, startTransition] = useTransition();
  const left = list.openCount - (list.items.length - items.length);

  function tick(id: number) {
    const before = items;
    setItems((prev) => prev.filter((i) => i.id !== id));
    startTransition(async () => {
      const result = await updateListItem(id, { completed: true }).catch(() => null);
      if (result?.success) {
        toast.success("Ticked off.");
        router.refresh();
        return;
      }
      setItems(before);
      toast.error(result?.error ?? "That didn't save. Try again.");
    });
  }

  return (
    <Card className="rounded-3xl px-[1.125rem] pb-2 pt-3.5">
      <div className="mb-1 flex items-center gap-2.5">
        <ListArt picture={listPictureFor(list.name)} className="h-10 w-10" />
        <h2 className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight">{list.name}</h2>
        <Link href={`/lists/${list.id}`} className="shrink-0 py-2 text-sm font-semibold text-primary">
          {left > 0 ? `${left} left` : "Open list"}
        </Link>
      </div>
      {left === 0 ? <p className="py-2.5 text-muted-foreground">Nothing left to do.</p> : null}
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <TickBox checked={false} onChange={() => tick(item.id)} />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.quantity > 1 ? (
                <span className="text-sm font-semibold text-muted-foreground">x {item.quantity}</span>
              ) : null}
            </label>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function HomeListRow({ list }: { list: HomeList }) {
  return (
    <Link href={`/lists/${list.id}`} className="block">
      <Card className="flex items-center gap-3 rounded-[1.375rem] px-[1.125rem] py-2.5">
        <ListArt picture={listPictureFor(list.name)} className="h-11 w-11" />
        <span className="min-w-0 flex-1 truncate">{list.name}</span>
        <span className="shrink-0 font-semibold text-primary">
          {list.openCount > 0 ? `${list.openCount} left` : "Nothing left"}
        </span>
      </Card>
    </Link>
  );
}
