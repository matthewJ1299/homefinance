"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadExport } from "./download-export";

export function ExportTransactionsSettings() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleExport = async () => {
    setMessage(null);
    setPending(true);
    try {
      const result = await downloadExport("/api/export/transactions", "homefinance-transactions.csv");
      if (result === "unauthorized") setMessage("Sign in again to export.");
      else if (result === "failed") setMessage("Export failed. Try again.");
      else setMessage("Download started.");
    } catch {
      setMessage("Export failed. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div>
        <h2 className="text-sm font-medium">Export transactions</h2>
        <p className="text-xs text-muted-foreground mt-1">
          All your own spending and income as a CSV file, which opens in Excel or Google Sheets. The
          amount_major column is in rand; the other amount column is in cents.
        </p>
      </div>
      <Button type="button" onClick={handleExport} disabled={pending}>
        {pending ? "Preparing…" : "Download CSV"}
      </Button>
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
    </section>
  );
}
