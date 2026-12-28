"use client";

import { nowInAppTz } from "@/lib/utils/app-timezone";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDays,
  addMonths,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  EventFormDialog,
  buildCalendarEventApiBody,
  type CalendarEventFormValues,
} from "./event-form-dialog";
import type { CalendarEventOccurrence } from "@/lib/services/calendar.service";
import { occurrenceCoversDate } from "@/lib/utils/calendar-occurrence";
import { useMonthGridSwipeNavigation } from "@/hooks/use-month-grid-swipe-navigation";
import { MonthGrid } from "./month-grid";
import { DaySchedule } from "./day-schedule";
import { useAddSheet } from "@/components/add/add-sheet-context";
import { MonthArt } from "@/components/illustrations";
import { usePeople, usePersonTone } from "@/components/people/people-context";
import { cn } from "@/lib/utils";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

const AGENDA_DAYS = 14;
const CHIP = "min-h-11 cursor-pointer rounded-2xl px-4 text-[0.95rem] font-semibold";
const ARROW =
  "flex h-11 w-8 shrink-0 cursor-pointer sm:w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground";

type CalendarView = "list" | "month";
const VIEW_KEY = "calendar:view";

/** Remembered on this device. It starts on the list, so the server and first render agree. */
function useCalendarView(): [CalendarView, (view: CalendarView) => void] {
  const [view, setView] = useState<CalendarView>("list");
  useEffect(() => {
    try {
      if (localStorage.getItem(VIEW_KEY) === "month") setView("month");
    } catch {
      // Storage unavailable: keep the default.
    }
  }, []);
  return [
    view,
    (next) => {
      setView(next);
      try {
        localStorage.setItem(VIEW_KEY, next);
      } catch {
        // Not remembered, which is fine.
      }
    },
  ];
}

const getTodayDateStr = () => nowInAppTz().date;

function getMonthRange(date: Date): { start: string; end: string } {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const first = `${y}-${m}-01`;
  const lastDay = new Date(y, date.getMonth() + 1, 0).getDate();
  const last = `${y}-${m}-${String(lastDay).padStart(2, "0")}`;
  return { start: first, end: last };
}

export function CalendarClientCustom() {
  const queryClient = useQueryClient();
  const { me } = usePeople();
  const toneOf = usePersonTone();
  const [view, setView] = useCalendarView();
  const router = useRouter();

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const range = useMemo(() => getMonthRange(currentDate), [currentDate]);

  // Whole weeks, so the days either side of the month show their events too, and
  // the list view can run past the 31st.
  const fetched = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    return { start: format(start, "yyyy-MM-dd"), end: format(addDays(start, 52), "yyyy-MM-dd") };
  }, [currentDate]);

  const todayDate = useMemo(() => getTodayDateStr(), []);

  const [selectedDate, setSelectedDate] = useState<string>(() => todayDate);
  const [personFilter, setPersonFilter] = useState<number | null>(null);
  const addSheet = useAddSheet();
  const [formOpen, setFormOpen] = useState(false);
  const [formDate, setFormDate] = useState<string | undefined>();
  const [formTime, setFormTime] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [initialFormValues, setInitialFormValues] = useState<CalendarEventFormValues | null>(null);

  useEffect(() => {
    if (selectedDate < range.start || selectedDate > range.end) {
      setSelectedDate(range.start);
    }
  }, [range.start, range.end, selectedDate]);

  const { data: occurrences = [], isLoading } = useQuery({
    queryKey: ["calendar-events", fetched.start, fetched.end],
    queryFn: async () => {
      const res = await fetch(
        `/api/calendar/events?start=${encodeURIComponent(fetched.start)}&end=${encodeURIComponent(fetched.end)}`
      );
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json() as Promise<CalendarEventOccurrence[]>;
    },
  });

  // Whose calendar, as the primary filter. Category colour stays secondary --
  // "is this mine or theirs" is what a shared calendar gets asked first.
  const people = useMemo(() => {
    const seen = new Map<number, string>();
    for (const o of occurrences) seen.set(o.createdByUserId, o.createdByName);
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [occurrences]);

  const visibleOccurrences = useMemo(
    () => (personFilter == null ? occurrences : occurrences.filter((o) => o.createdByUserId === personFilter)),
    [occurrences, personFilter]
  );

  /** The next two weeks from the selected day, one entry per day that has something on. */
  const agenda = useMemo(() => {
    const from = parseISO(selectedDate);
    return Array.from({ length: AGENDA_DAYS }, (_, i) => format(addDays(from, i), "yyyy-MM-dd"))
      .map((date) => ({
        date,
        // A trip is listed on the day it starts, not on every day it covers.
        events: visibleOccurrences.filter((o) =>
          date === selectedDate ? occurrenceCoversDate(o, date) : o.date === date
        ),
      }))
      .filter((day) => day.events.length > 0 || day.date === selectedDate);
  }, [visibleOccurrences, selectedDate]);

  const selectDay = useCallback((dateStr: string) => {
    setSelectedDate(dateStr);
    setCurrentDate((shown) => {
      const picked = parseISO(dateStr);
      return isSameMonth(picked, shown) ? shown : picked;
    });
  }, []);

  const openAddForDate = useCallback((dateStr: string) => {
    setSelectedDate(dateStr);
    setEditingEventId(null);
    setInitialFormValues(null);
    setFormDate(dateStr);
    setFormTime(null);
    setFormOpen(true);
  }, []);

  const openEditForOccurrence = useCallback(
    (occurrence: CalendarEventOccurrence) => {
      setEditingEventId(occurrence.eventId);
      setSelectedDate(occurrence.date);
      setFormDate(occurrence.date);
      setFormTime(occurrence.time);
      setInitialFormValues(null);

      queryClient
        .fetchQuery({
          queryKey: ["calendar-event", occurrence.eventId],
          queryFn: async () => {
            const res = await fetch(`/api/calendar/events/${occurrence.eventId}`);
            if (!res.ok) throw new Error("Failed to fetch event");
            return res.json();
          },
        })
        .then(
          (data: {
            name: string;
            location: string | null;
            date: string;
            time: string | null;
            endTime: string | null;
            endDate: string | null;
            notes: string | null;
            recurrenceType: "none" | "weekly" | "monthly" | "yearly";
            recurrenceDayOfMonth: number | null;
            reminders: { offsetMinutes: number; sendTime: string | null }[] | null;
            categoryId: number | null;
            isShared: boolean;
            priority: number;
            expectedCostMinor: number | null;
          }) => {
            setInitialFormValues({
              name: data.name,
              location: data.location ?? null,
              date: data.date,
              endDate: data.endDate ?? null,
              time: data.time ?? null,
              endTime: data.endTime ?? null,
              notes: data.notes ?? null,
              recurrenceType: data.recurrenceType,
              recurrenceDayOfMonth: data.recurrenceDayOfMonth ?? null,
              reminders: data.reminders ?? [],
              categoryId: data.categoryId ?? null,
              isShared: data.isShared !== false,
              priority: typeof data.priority === "number" ? data.priority : 2,
              expectedCostMinor: data.expectedCostMinor ?? null,
            });
            setFormOpen(true);
          }
        )
        .catch(() => {
          setInitialFormValues({
            name: occurrence.name,
            location: occurrence.location,
            date: occurrence.date,
            endDate: occurrence.endDate ?? null,
            time: occurrence.time,
            endTime: occurrence.endTime ?? null,
            notes: occurrence.notes,
            recurrenceType: "none",
            recurrenceDayOfMonth: null,
            reminders: [],
            categoryId: occurrence.categoryId ?? null,
            isShared: occurrence.isShared,
            priority: occurrence.priority ?? 2,
            expectedCostMinor: occurrence.expectedCostMinor,
          });
          setFormOpen(true);
        });
    },
    [queryClient]
  );

  const createMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch("/api/calendar/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to create event");
      }
      const data = (await res.json().catch(() => ({}))) as { id?: number };
      return data.id as number | undefined;
    },
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: ["calendar-events"] });
      const tempId = -Date.now();
      const optimistic: CalendarEventOccurrence = {
        eventId: tempId,
        date: String(body.date ?? ""),
        endDate: (body.endDate as string | null | undefined) ?? null,
        time: (body.time as string | null | undefined) ?? null,
        endTime: (body.endTime as string | null | undefined) ?? null,
        name: String(body.name ?? "New event"),
        location: (body.location as string | null | undefined) ?? null,
        notes: (body.notes as string | null | undefined) ?? null,
        createdByUserId: me?.id ?? 0,
        createdByName: me?.name ?? "You",
        recurrenceType: String(body.recurrenceType ?? "none"),
        reminderMinutes: null,
        reminders: [],
        expectedCostMinor: (body.expectedCostMinor as number | null | undefined) ?? null,
        expenseCategoryId: null,
        loggedExpenseId: null,
        categoryId: (body.categoryId as number | null | undefined) ?? null,
        categoryName: null,
        categoryColor: null,
        isShared: (body.isShared as boolean | undefined) ?? true,
        priority: (body.priority as number | undefined) ?? 0,
      };
      const key = ["calendar-events", fetched.start, fetched.end] as const;
      const previous = queryClient.getQueryData<CalendarEventOccurrence[]>(key) ?? [];
      if (optimistic.date >= fetched.start && optimistic.date <= fetched.end) {
        queryClient.setQueryData<CalendarEventOccurrence[]>(key, [optimistic, ...previous]);
      }
      return { key, previous, tempId };
    },
    onError: (err, _body, ctx) => {
      if (ctx) queryClient.setQueryData(ctx.key, ctx.previous);
      toast.error(err instanceof Error ? err.message : "Failed to create event.");
    },
    onSuccess: (id, _body, ctx) => {
      toast.success("Event added.");
      if (ctx?.tempId != null && id != null) {
        queryClient.setQueryData<CalendarEventOccurrence[]>(ctx.key, (prev) =>
          (prev ?? []).map((o) => (o.eventId === ctx.tempId ? { ...o, eventId: id } : o))
        );
      }
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: Record<string, unknown> }) => {
      const res = await fetch(`/api/calendar/events/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to update event");
      }
    },
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: ["calendar-events"] });
      const key = ["calendar-events", fetched.start, fetched.end] as const;
      const previous = queryClient.getQueryData<CalendarEventOccurrence[]>(key) ?? [];
      queryClient.setQueryData<CalendarEventOccurrence[]>(key, (prev) =>
        (prev ?? []).map((o) => (o.eventId === id ? ({ ...o, ...body } as CalendarEventOccurrence) : o))
      );
      return { key, previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx) queryClient.setQueryData(ctx.key, ctx.previous);
      toast.error(err instanceof Error ? err.message : "Failed to update event.");
    },
    onSuccess: () => {
      toast.success("Event updated.");
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/calendar/events/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete event");
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["calendar-events"] });
      const key = ["calendar-events", fetched.start, fetched.end] as const;
      const previous = queryClient.getQueryData<CalendarEventOccurrence[]>(key) ?? [];
      queryClient.setQueryData<CalendarEventOccurrence[]>(key, (prev) =>
        (prev ?? []).filter((o) => o.eventId !== id)
      );
      return { key, previous };
    },
    onError: (err, _id, ctx) => {
      if (ctx) queryClient.setQueryData(ctx.key, ctx.previous);
      toast.error(err instanceof Error ? err.message : "Failed to delete event.");
    },
    onSuccess: () => {
      toast.success("Event deleted.");
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    },
  });

  const handleFormSubmit = useCallback(
    async (values: Parameters<typeof buildCalendarEventApiBody>[0]) => {
      const body = buildCalendarEventApiBody(values);
      if (editingEventId != null) {
        await updateMutation.mutateAsync({ id: editingEventId, body });
      } else {
        await createMutation.mutateAsync(body);
      }
      void router.refresh();
    },
    [editingEventId, updateMutation, createMutation, router]
  );

  const handleFormDelete = useCallback(
    async (eventId: number) => {
      await deleteMutation.mutateAsync(eventId);
      void router.refresh();
    },
    [deleteMutation, router]
  );

  const goPrevMonth = useCallback(() => setCurrentDate((d) => addMonths(d, -1)), []);
  const goNextMonth = useCallback(() => setCurrentDate((d) => addMonths(d, 1)), []);

  const { monthGridSwipeProps } = useMonthGridSwipeNavigation({
    onPrevMonth: goPrevMonth,
    onNextMonth: goNextMonth,
  });

  const logCost = addSheet
    ? (o: CalendarEventOccurrence) =>
        addSheet.open({
          categoryId: o.expenseCategoryId ?? undefined,
          amountMinor: o.expectedCostMinor ?? undefined,
          note: o.name,
        })
    : undefined;

  const dayTitle = (date: string) => {
    if (date === todayDate) return "Today";
    if (date === format(addDays(parseISO(todayDate), 1), "yyyy-MM-dd")) return "Tomorrow";
    return format(parseISO(date), "EEEE d MMMM");
  };

  const week = Array.from({ length: 7 }, (_, i) =>
    addDays(startOfWeek(parseISO(selectedDate), { weekStartsOn: 1 }), i)
  );

  const day = (date: string, events: CalendarEventOccurrence[], className?: string) => (
    <section key={date} className={className}>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3 px-0.5">
        <h2 className="text-xl font-semibold tracking-tight">{dayTitle(date)}</h2>
        {date === selectedDate ? (
          <Button type="button" size="sm" onClick={() => openAddForDate(date)} className="h-11 gap-1.5">
            <Plus className="h-4 w-4" aria-hidden />
            Add event
          </Button>
        ) : null}
      </div>
      {events.length === 0 ? (
        <p className="px-0.5 text-muted-foreground">{isLoading ? "Loading events…" : "Nothing on."}</p>
      ) : (
        <DaySchedule
          occurrences={events}
          onSelectOccurrence={openEditForOccurrence}
          onLogCost={logCost}
        />
      )}
    </section>
  );

  return (
    <div className="space-y-4 px-3 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
        <div className="flex min-w-0 items-center">
          <h1 className="mr-0.5 truncate text-[1.75rem] font-semibold leading-9 sm:text-[2rem] tracking-tight">
            {format(currentDate, "MMMM")}
            {currentDate.getFullYear() !== parseISO(todayDate).getFullYear() ? (
              <span className="text-lg text-muted-foreground"> {format(currentDate, "yyyy")}</span>
            ) : null}
          </h1>
          <button type="button" onClick={goPrevMonth} aria-label="Previous month" className={ARROW}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={goNextMonth} aria-label="Next month" className={ARROW}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        {/* A wide screen has room for both, so there is nothing to switch. */}
        <div role="group" aria-label="Calendar view" className="flex gap-1 rounded-[1.125rem] bg-card p-1 lg:hidden">
          {(["list", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-11 cursor-pointer rounded-[0.875rem] px-2.5 sm:px-3.5 text-[0.95rem] font-semibold",
                view === v && "bg-emphasis text-emphasis-foreground"
              )}
            >
              {v === "list" ? "List" : "Month"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-12 items-center gap-2">
        {people.length > 1 ? (
          <div className="flex min-w-0 flex-1 flex-wrap gap-2" role="group" aria-label="Whose events">
            <button
              type="button"
              onClick={() => setPersonFilter(null)}
              aria-pressed={personFilter == null}
              className={cn(CHIP, personFilter == null ? "bg-emphasis text-emphasis-foreground" : "bg-card")}
            >
              Everyone
            </button>
            {people.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPersonFilter(p.id)}
                aria-pressed={personFilter === p.id}
                className={cn(
                  CHIP,
                  "bg-person-surface text-person-text",
                  toneOf(p),
                  personFilter === p.id && "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                )}
              >
                {p.name.split(" ")[0]}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex-1" />
        )}
        <MonthArt month={currentDate.getMonth()} className="h-[3.375rem] w-[4.625rem]" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className={cn(view === "list" && "hidden lg:block")}>
          <Card className="touch-pan-y rounded-3xl px-2 pb-2 pt-3.5 sm:px-4 sm:pb-4" {...monthGridSwipeProps}>
            <MonthGrid
              currentDate={currentDate}
              selectedDate={selectedDate}
              todayDate={todayDate}
              occurrences={visibleOccurrences}
              onSelectDate={selectDay}
              onSelectSpanningOccurrence={openEditForOccurrence}
            />
          </Card>
        </div>

        {view === "list" ? (
          <Card className="grid grid-cols-7 rounded-3xl p-2 lg:hidden">
            {week.map((d) => {
              const date = format(d, "yyyy-MM-dd");
              const events = visibleOccurrences.filter((o) => occurrenceCoversDate(o, date));
              const owners = [...new Map(events.map((o) => [o.createdByUserId, o.createdByName])).entries()];
              const selected = date === selectedDate;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => selectDay(date)}
                  aria-pressed={selected}
                  aria-label={`${format(d, "EEEE d MMMM")}, ${events.length} ${events.length === 1 ? "event" : "events"}`}
                  className={cn(
                    "flex h-[4.875rem] cursor-pointer flex-col items-center justify-center rounded-[1.125rem] text-[0.8125rem]",
                    selected && "bg-emphasis text-emphasis-foreground"
                  )}
                >
                  {format(d, "EEE")}
                  <span className={cn("text-xl font-medium leading-7", date === todayDate && "font-bold")}>
                    {format(d, "d")}
                  </span>
                  <span className="mt-0.5 flex h-2 gap-1">
                    {owners.slice(0, 3).map(([id, name]) => (
                      <span key={id} className={cn("h-[7px] w-[7px] rounded-full bg-person-mark", toneOf({ id, name }))} />
                    ))}
                  </span>
                </button>
              );
            })}
          </Card>
        ) : null}

        <div className="space-y-5">
          {agenda.map(({ date, events }) =>
            // Month view on a phone answers for the tapped day only.
            day(date, events, view === "month" && date !== selectedDate ? "hidden lg:block" : undefined)
          )}
        </div>
      </div>

      <EventFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        defaultDate={formDate}
        defaultTime={formTime}
        initialValues={initialFormValues}
        eventId={editingEventId}
        onSubmit={handleFormSubmit}
        onDelete={editingEventId != null ? handleFormDelete : undefined}
      />
    </div>
  );
}
