"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet } from "@/components/ui/sheet";
import { createList } from "@/lib/actions/shared-list.actions";
import type { ListVisibility } from "@/lib/repositories/interfaces/shared-list.repository";

export function NewListButton({ scope }: { scope: ListVisibility }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    if (!name) return;
    setError("");
    startTransition(async () => {
      const result = await createList({ name, visibility: scope }).catch(() => null);
      if (!result?.success) {
        setError(result?.error ?? "That list didn't save. Try again.");
        return;
      }
      setOpen(false);
      toast.success("List created.");
      router.refresh();
    });
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} className="h-11 gap-1.5">
        <Plus className="h-4 w-4" aria-hidden />
        New list
      </Button>
      {open ? (
        <Sheet open onOpenChange={setOpen} label="New list">
          <form onSubmit={submit} className="space-y-4 px-4 pb-6 pt-2">
            <h2 className="text-xl font-semibold tracking-tight">New list</h2>
            <div className="space-y-2">
              <Label htmlFor="new-list-name">Name</Label>
              <Input id="new-list-name" name="name" maxLength={100} required autoFocus />
              <p className="text-sm text-muted-foreground">
                {scope === "shared" ? "Everyone in the house can see it." : "Only you can see it."}
              </p>
            </div>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={pending} className="h-12 w-full">
              {pending ? "Creating…" : "Create list"}
            </Button>
          </form>
        </Sheet>
      ) : null}
    </>
  );
}
