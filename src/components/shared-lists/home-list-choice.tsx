"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { House } from "lucide-react";
import { toast } from "sonner";
import { usePropSyncedState } from "@/hooks/use-prop-synced-state";
import { setHomeList } from "@/lib/actions/shared-list.actions";

/** Which list is on this person's Home, and a way to change it. */
export function useHomeList(homeListId: number | null) {
  const router = useRouter();
  const [current, setCurrent] = usePropSyncedState(homeListId);
  const [isPending, startTransition] = useTransition();

  function choose(listId: number) {
    const before = current;
    setCurrent(listId);
    startTransition(async () => {
      const result = await setHomeList(listId).catch(() => null);
      if (result?.success) {
        toast.success("This list is now on your Home.");
        router.refresh();
        return;
      }
      setCurrent(before);
      toast.error(result?.error ?? "That didn't save. Try again.");
    });
  }

  return { current, choose, isPending };
}

export function HomeListChoice({
  listId,
  home,
}: {
  listId: number;
  home: ReturnType<typeof useHomeList>;
}) {
  if (home.current === listId) {
    return (
      <span className="flex min-h-11 items-center gap-1.5 text-[0.95rem] text-muted-foreground">
        <House className="h-4 w-4" aria-hidden />
        On your Home
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => home.choose(listId)}
      disabled={home.isPending}
      className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl text-[0.95rem] font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <House className="h-4 w-4" aria-hidden />
      Show on Home
    </button>
  );
}
