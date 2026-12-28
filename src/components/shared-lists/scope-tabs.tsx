import Link from "next/link";
import type { ListVisibility } from "@/lib/repositories/interfaces/shared-list.repository";
import { cn } from "@/lib/utils";

const TABS: { scope: ListVisibility; label: string }[] = [
  { scope: "shared", label: "Shared" },
  { scope: "personal", label: "Personal" },
];

export function ScopeTabs({ scope }: { scope: ListVisibility }) {
  return (
    <nav aria-label="Which lists" className="flex flex-wrap gap-1 rounded-[1.125rem] bg-card p-1">
      {TABS.map((tab) => (
        <Link
          key={tab.scope}
          href={`/lists?scope=${tab.scope}`}
          aria-current={tab.scope === scope ? "page" : undefined}
          className={cn(
            "flex h-11 items-center rounded-[0.875rem] px-3.5 text-[0.95rem] font-semibold",
            tab.scope === scope && "bg-emphasis text-emphasis-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
