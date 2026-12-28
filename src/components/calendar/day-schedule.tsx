"use client";

import { format, parseISO } from "date-fns";
import { Lock, MapPin } from "lucide-react";
import { formatTime24 } from "@/lib/utils/format-time";
import { formatRand } from "@/lib/utils/currency";
import { EventArt } from "@/components/illustrations";
import { usePersonTone } from "@/components/people/people-context";
import { eventPictureFor } from "@/lib/illustrations/match";
import { cn } from "@/lib/utils";
import type { CalendarEventOccurrence } from "@/lib/services/calendar.service";
import { occurrenceSegmentEnd } from "@/lib/utils/calendar-occurrence";

const PRIORITY_LABELS: Record<number, string> = {
  1: "Low",
  2: "Normal",
  3: "High",
  4: "Urgent",
};

export function DaySchedule({
  occurrences,
  onSelectOccurrence,
  onLogCost,
}: {
  occurrences: CalendarEventOccurrence[];
  onSelectOccurrence?: (occurrence: CalendarEventOccurrence) => void;
  /** Opens the Add sheet prefilled from the event's expected cost. */
  onLogCost?: (occurrence: CalendarEventOccurrence) => void;
}) {
  const toneOf = usePersonTone();
  if (occurrences.length === 0) return null;

  const sorted = [...occurrences].sort((a, b) => {
    const tA = a.time ?? "";
    const tB = b.time ?? "";
    const tc = tA.localeCompare(tB);
    if (tc !== 0) return tc;
    return (b.priority ?? 2) - (a.priority ?? 2);
  });

  return (
    <div className="space-y-2">
      {sorted.map((o, idx) => {
        const segEnd = occurrenceSegmentEnd(o);
        const start = formatTime24(o.time);
        const end = formatTime24(o.endTime);
        const when = !start ? "All day" : end ? `${start} to ${end}` : start;
        const picture = eventPictureFor(o.name);
        const priority = o.priority ?? 2;

        return (
          <div
            key={`${o.eventId}-${o.date}-${o.time ?? "all"}-${idx}`}
            className={cn(
              "relative rounded-[1.25rem] bg-person-surface px-4 py-3 text-person-text",
              toneOf({ id: o.createdByUserId, name: o.createdByName })
            )}
          >
            <button
              type="button"
              onClick={() => onSelectOccurrence?.(o)}
              className="flex w-full cursor-pointer touch-manipulation items-center gap-3 text-left after:absolute after:inset-0 after:rounded-[1.25rem] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{o.name}</span>
                <span className="flex flex-wrap items-center gap-x-1.5 text-sm">
                  {o.createdByName.split(" ")[0]}
                  {!o.isShared ? <Lock className="h-3 w-3" aria-label="Only you can see this" /> : null}
                  {segEnd > o.date
                    ? `· ${format(parseISO(o.date), "d MMM")} to ${format(parseISO(segEnd), "d MMM")}`
                    : null}
                  {priority !== 2 ? `· ${PRIORITY_LABELS[priority] ?? "Normal"} priority` : null}
                </span>
              </span>
              {picture ? <EventArt picture={picture} className="h-9 w-9" /> : null}
              <span className="shrink-0 text-sm tabular-nums">{when}</span>
            </button>
            {o.notes ? <p className="mt-1.5 line-clamp-2 text-sm leading-snug">{o.notes}</p> : null}
            {o.location ? (
              <p className="mt-1.5 flex items-center gap-1 text-sm">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{o.location}</span>
              </p>
            ) : null}
            {/* An expected cost is a spend waiting to happen; logging it from here
                beats remembering it later. loggedExpenseId stops it firing twice. */}
            {o.expectedCostMinor != null ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm">
                <span>
                  Expected {formatRand(o.expectedCostMinor)}
                  {o.categoryName ? ` · ${o.categoryName}` : ""}
                </span>
                {o.loggedExpenseId != null ? (
                  <span className="font-semibold">Logged</span>
                ) : onLogCost ? (
                  // Above the button that covers the block.
                  <button
                    type="button"
                    onClick={() => onLogCost(o)}
                    className="relative z-10 -my-2 min-h-11 cursor-pointer px-1 font-semibold underline underline-offset-4"
                  >
                    Log it
                  </button>
                ) : null}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
