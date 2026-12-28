"use client";

import Link from "next/link";
import { format, parseISO } from "date-fns";
import { usePersonTone } from "@/components/people/people-context";
import { EventArt, Hills } from "@/components/illustrations";
import { eventPictureFor } from "@/lib/illustrations/match";
import { Card } from "@/components/ui/card";
import { formatTime24 } from "@/lib/utils/format-time";
import { cn } from "@/lib/utils";

export interface HomeEvent {
  id: number;
  name: string;
  /** yyyy-MM-dd */
  date: string;
  time: string | null;
  ownerId: number;
  ownerName: string;
}

const timeOf = (e: HomeEvent) => formatTime24(e.time) || "All day";
const firstName = (name: string) => name.split(" ")[0];

/** The day as a timeline. For the Home that leads with the family rather than money. */
export function TodayCard({ today, next }: { today: HomeEvent[]; /** The first event after today. */ next: HomeEvent | null }) {
  const toneOf = usePersonTone();
  return (
    <Card className="rounded-3xl px-4 pb-4 pt-3.5">
      <div className="mb-3 flex items-end justify-between pl-0.5">
        <h2 className="text-xl font-semibold tracking-tight">Today</h2>
        <Hills className="h-12 w-[5.5rem]" />
      </div>
      {today.length === 0 ? (
        <p className="px-0.5 pb-1 text-muted-foreground">Nothing on today.</p>
      ) : (
        <ul className="space-y-2">
          {today.map((e) => {
            const picture = eventPictureFor(e.name);
            return (
              <li key={`${e.id}-${e.date}`} className="flex items-center gap-2.5">
                <span className="w-12 shrink-0 text-sm tabular-nums text-muted-foreground">
                  {timeOf(e)}
                </span>
                <Link
                  href="/calendar"
                  className={cn(
                    "flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-person-surface px-3.5 py-2 text-person-text",
                    toneOf({ id: e.ownerId, name: e.ownerName })
                  )}
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{e.name}</span>
                  {picture ? <EventArt picture={picture} className="h-7 w-7" /> : null}
                  <span className="shrink-0 text-sm">{firstName(e.ownerName)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {next ? (
        <Link
          href="/calendar"
          className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t px-0.5 pt-2 text-sm text-muted-foreground"
        >
          <span className="min-w-0 truncate">Next: {next.name}</span>
          <span className="shrink-0">{format(parseISO(next.date), "EEE d MMM")}</span>
        </Link>
      ) : null}
    </Card>
  );
}

/** The day in one row, for the Home that leads with money. */
export function NextEventRow({ today, next }: { today: HomeEvent[]; next: HomeEvent | null }) {
  const toneOf = usePersonTone();
  const event = today[0] ?? next;
  if (!event) return null;
  const others = today.length - 1;
  return (
    <Link
      href="/calendar"
      className={cn(
        "flex items-center gap-3 rounded-[1.375rem] bg-person-surface px-[1.125rem] py-3 text-person-text",
        toneOf({ id: event.ownerId, name: event.ownerName })
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{event.name}</span>
        <span className="block text-sm">
          {firstName(event.ownerName)}
          {today.length === 0 ? ", nothing on today" : others > 0 ? `, and ${others} more today` : ""}
        </span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">
        {today.length > 0 ? timeOf(event) : format(parseISO(event.date), "EEE d MMM")}
      </span>
    </Link>
  );
}
