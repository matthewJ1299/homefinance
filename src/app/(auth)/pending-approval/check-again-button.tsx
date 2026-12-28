"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** The page redirects once access opens, so still being here is the answer. */
export function CheckAgainButton() {
  const router = useRouter();
  const [checking, startChecking] = useTransition();
  const [checked, setChecked] = useState(false);

  return (
    <>
      <Button
        type="button"
        disabled={checking}
        onClick={() =>
          startChecking(() => {
            router.refresh();
            setChecked(true);
          })
        }
      >
        {checking ? "Checking…" : "Check again"}
      </Button>
      <p role="status" className="order-last w-full empty:hidden">
        {checked && !checking ? "Checked just now. Nothing has changed yet." : ""}
      </p>
    </>
  );
}
