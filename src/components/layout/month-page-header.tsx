import type { ReactNode } from "react";
import { MonthNavigator } from "./month-navigator";

/** The title and month switcher, in the same place on every page that has a month. */
export function MonthPageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{title}</h1>
      <div className="flex items-center gap-2">
        <MonthNavigator className="flex-1 print:hidden" />
        {actions}
      </div>
    </div>
  );
}
