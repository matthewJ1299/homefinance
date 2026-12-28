"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";

/** The only place a generated password is ever shown. Closing it forgets it. */
export function TempPasswordDialog({
  issued,
  onClose,
}: {
  issued: { name: string; tempPassword: string } | null;
  onClose: () => void;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(issued?.tempPassword ?? "");
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Could not copy. Select and copy the password manually.");
    }
  }

  return (
    <Dialog open={issued != null} onOpenChange={(open) => !open && onClose()}>
      <DialogHeader>Temporary password</DialogHeader>
      <p className="text-sm text-muted-foreground">
        Share this with {issued?.name} once. It will not be shown again. They choose a new password
        when they sign in.
      </p>
      <p className="mt-3 rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm break-all">
        {issued?.tempPassword}
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button type="button" onClick={copy}>
          Copy password
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
