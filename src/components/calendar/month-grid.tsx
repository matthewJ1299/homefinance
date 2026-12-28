"use client";

import { useMemo } from "react";
import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { CalendarEventOccurrence } from "@/lib/services/calendar.service";
import { occurrenceSegmentEnd } from "@/lib/utils/calendar-occurrence";
import { cn } from "@/lib/utils";
import { usePersonTone } from "@/components/people/people-context";

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Up to three people, one bar each. More than that is unreadable at this size. */
function uniqueOwners(occurrences: CalendarEventOccurrence[]) {
  const owners = new Map<string, { id: number; name: string }>();
  for (const o of occurrences) {
    owners.set(`${o.createdByUserId}:${o.createdByName}`, {
      id: o.createdByUserId,
      name: o.createdByName,
    });
  }
  return [...owners.values()].slice(0, 3);
}

function isSingleDayOccurrence(o: CalendarEventOccurrence): boolean {
  return !o.endDate || o.endDate <= o.date;
}

function singleDayEventsByDate(occurrences: CalendarEventOccurrence[]): Map<string, CalendarEventOccurrence[]> {
  const map = new Map<string, CalendarEventOccurrence[]>();
  for (const o of occurrences) {
    if (!isSingleDayOccurrence(o)) continue;
    if (!map.has(o.date)) map.set(o.date, []);
    map.get(o.date)!.push(o);
  }
  return map;
}

function multiDayOccurrences(occurrences: CalendarEventOccurrence[]): CalendarEventOccurrence[] {
  return occurrences.filter((o) => o.endDate != null && o.endDate > o.date);
}

type SpanningPill = {
  occurrence: CalendarEventOccurrence;
  colStart: number;
  colEnd: number;
  row: number;
};

function packSpanningPills(
  weekDates: string[],
  multi: CalendarEventOccurrence[]
): { pills: SpanningPill[]; rowCount: number } {
  const weekStart = weekDates[0];
  const weekEnd = weekDates[6];
  type Slot = { o: CalendarEventOccurrence; colStart: number; colEnd: number };
  const slots: Slot[] = [];

  for (const o of multi) {
    const segEnd = occurrenceSegmentEnd(o);
    if (o.date > weekEnd || segEnd < weekStart) continue;
    const visStart = o.date < weekStart ? weekStart : o.date;
    const visEnd = segEnd > weekEnd ? weekEnd : segEnd;
    const colStart = weekDates.indexOf(visStart);
    const colEnd = weekDates.indexOf(visEnd);
    if (colStart === -1 || colEnd === -1) continue;
    slots.push({ o, colStart, colEnd });
  }

  slots.sort((a, b) => {
    if (a.colStart !== b.colStart) return a.colStart - b.colStart;
    return b.colEnd - b.colStart - (a.colEnd - a.colStart);
  });

  const rowIntervals: [number, number][][] = [];
  const pills: SpanningPill[] = [];

  for (const s of slots) {
    let row = 0;
    for (;;) {
      const intervals = rowIntervals[row] ?? [];
      const clash = intervals.some(([rs, re]) => !(s.colEnd < rs || s.colStart > re));
      if (!clash) {
        if (!rowIntervals[row]) rowIntervals[row] = [];
        rowIntervals[row].push([s.colStart, s.colEnd]);
        pills.push({
          occurrence: s.o,
          colStart: s.colStart,
          colEnd: s.colEnd,
          row,
        });
        break;
      }
      row += 1;
    }
  }

  const rowCount = rowIntervals.length;
  return { pills, rowCount };
}

export function MonthGrid({
  currentDate,
  selectedDate,
  todayDate,
  occurrences,
  onSelectDate,
  onSelectSpanningOccurrence,
}: {
  currentDate: Date;
  selectedDate: string;
  todayDate: string;
  occurrences: CalendarEventOccurrence[];
  onSelectDate: (dateStr: string) => void;
  onSelectSpanningOccurrence?: (occurrence: CalendarEventOccurrence) => void;
}) {
  const toneOf = usePersonTone();
  const monthStart = startOfMonth(currentDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const weeksNeeded = Math.ceil(
    (differenceInCalendarDays(endOfMonth(monthStart), gridStart) + 1) / 7
  );
  const days = Array.from({ length: weeksNeeded * 7 }, (_, i) => addDays(gridStart, i));
  const singlesByDate = useMemo(() => singleDayEventsByDate(occurrences), [occurrences]);
  const multi = useMemo(() => multiDayOccurrences(occurrences), [occurrences]);

  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  return (
    <div className="w-full space-y-2">
      <div className="grid w-full grid-cols-7 text-[0.8125rem] text-muted-foreground">
        {weekDays.map((d) => (
          <div key={d} className="min-w-0 text-center py-0.5">
            {d}
          </div>
        ))}
      </div>

      <div className="w-full space-y-1">
        {weeks.map((week, weekIdx) => {
          const weekDateStrs = week.map((d) => format(d, "yyyy-MM-dd"));
          const { pills, rowCount } = packSpanningPills(weekDateStrs, multi);
          const pillRowStyle =
            rowCount > 0
              ? ({ gridTemplateRows: `repeat(${rowCount}, 18px)` } as const)
              : undefined;

          return (
            <div key={`week-${weekIdx}`} className="w-full space-y-0.5">
              <div className="grid w-full grid-cols-7 gap-0.5 sm:gap-1 min-w-0">
                {week.map((d) => {
                  const dateStr = format(d, "yyyy-MM-dd");
                  const inMonth = isSameMonth(d, currentDate);
                  const isSelected = dateStr === selectedDate;
                  const isToday = dateStr === todayDate;
                  const dayEvents = singlesByDate.get(dateStr) ?? [];
                  const owners = uniqueOwners(dayEvents);

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => onSelectDate(dateStr)}
                      className={cn(
                        "flex h-[3.625rem] w-full min-w-0 cursor-pointer touch-manipulation flex-col items-center gap-[3px] rounded-2xl pt-1.5 transition-colors sm:h-[4.25rem] sm:pt-2",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSelected ? "bg-muted" : "hover:bg-muted/50",
                        !inMonth && "text-muted-foreground"
                      )}
                      aria-label={`${format(d, "EEEE d MMMM")}, ${dayEvents.length} ${
                        dayEvents.length === 1 ? "event" : "events"
                      }`}
                      aria-pressed={isSelected}
                    >
                      <span
                        className={cn(
                          "flex h-7 min-w-7 items-center justify-center rounded-lg px-1 tabular-nums",
                          inMonth && "font-medium",
                          isToday && "bg-primary font-semibold text-primary-foreground"
                        )}
                      >
                        {format(d, "d")}
                      </span>
                      {owners.map((o) => (
                        <span
                          key={`${o.id}-${o.name}`}
                          className={cn("h-[5px] w-6 rounded-full bg-person-mark", toneOf(o))}
                        />
                      ))}
                    </button>
                  );
                })}
              </div>

              {rowCount > 0 ? (
                <div
                  className="grid w-full min-w-0 grid-cols-7 gap-0.5 sm:gap-1"
                  style={pillRowStyle}
                >
                  {pills.map((p) => {
                    const o = p.occurrence;
                    return (
                      <button
                        key={`${weekIdx}-${o.eventId}-${o.date}-r${p.row}`}
                        type="button"
                        style={{
                          gridColumn: `${p.colStart + 1} / ${p.colEnd + 2}`,
                          gridRow: p.row + 1,
                        }}
                        onClick={() => onSelectSpanningOccurrence?.(o)}
                        className={cn(
                          "cursor-pointer touch-manipulation truncate rounded-md bg-person-surface px-2 text-left text-xs font-semibold leading-[18px] text-person-text",
                          toneOf({ id: o.createdByUserId, name: o.createdByName })
                        )}
                        title={o.name}
                      >
                        {o.name}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
