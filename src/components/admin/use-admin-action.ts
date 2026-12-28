"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { AdminActionResult } from "@/lib/actions/admin/admin-auth";
import { showReportableError } from "@/lib/feedback/report-error";

/**
 * Runs an admin action with a pending state and a toast either way. The action
 * revalidates the admin pages, so nothing here needs to refresh them.
 *
 * `error` is for a sheet that stays open on failure: an open <dialog> covers the
 * toasts, so it has to show the message itself.
 */
export function useAdminAction() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run<T extends object>(
    action: () => Promise<AdminActionResult<T>>,
    options: {
      success: string;
      /** Runs inside the transition, before the request: for `useOptimistic`. */
      optimistic?: () => void;
      onSuccess?: (result: T) => void;
      onSettled?: () => void;
    }
  ) {
    setError(null);
    startTransition(async () => {
      options.optimistic?.();
      try {
        const result = await action();
        if (result.success) {
          toast.success(options.success);
          options.onSuccess?.(result);
        } else {
          setError(result.error);
          if (result.reportable) {
            showReportableError(result.error, { attemptedAction: "Admin change" });
          } else {
            toast.error(result.error);
          }
        }
      } catch {
        // The request itself never made it there or back.
        const message = "Couldn't reach the server. Check your connection and try again.";
        setError(message);
        toast.error(message);
      } finally {
        options.onSettled?.();
      }
    });
  }

  return { isPending, error, run };
}
