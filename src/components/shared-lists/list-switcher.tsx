"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SharedList } from "@/lib/repositories/interfaces/shared-list.repository";
import { cn } from "@/lib/utils";

interface ListSwitcherProps {
  lists: SharedList[];
  currentList: SharedList;
}

export function ListSwitcher({ lists, currentList }: ListSwitcherProps) {
  const pathname = usePathname();
  if (lists.length <= 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {lists.map((list) => (
        <Link
          key={list.id}
          href={`/lists/${list.id}`}
          className={cn(
            "flex min-h-11 items-center rounded-2xl px-4 text-[0.95rem] font-semibold",
            pathname === `/lists/${list.id}` ? "bg-emphasis text-emphasis-foreground" : "bg-card"
          )}
        >
          {list.name}
        </Link>
      ))}
    </div>
  );
}
