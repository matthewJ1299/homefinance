"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SETTINGS_SECTIONS, type SettingsSectionKey } from "./settings-sections";

/**
 * Switches in place. Everything is already on the page, and going back to the
 * server for a tab lost about one tap in nine to a router fault.
 */
export function SettingsTabs({
  initial,
  sections,
}: {
  initial: SettingsSectionKey;
  sections: Record<SettingsSectionKey, ReactNode>;
}) {
  const [current, setCurrent] = useState(initial);

  function choose(key: SettingsSectionKey) {
    setCurrent(key);
    window.history.replaceState(null, "", `/settings?section=${key}`);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Settings</h1>
        <div
          role="group"
          aria-label="Settings sections"
          className="flex flex-wrap gap-1 self-start rounded-[1.125rem] bg-card p-1"
        >
          {SETTINGS_SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => choose(s.key)}
              aria-pressed={s.key === current}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-[0.875rem] px-3.5 text-[0.95rem] font-semibold",
                s.key === current && "bg-emphasis text-emphasis-foreground"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div key={current} className="space-y-8">
        {sections[current]}
      </div>
    </div>
  );
}
