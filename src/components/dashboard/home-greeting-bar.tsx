import type { HouseholdMember } from "@/lib/types/household-member";
import { AvatarCircle } from "@/components/ui/avatar-circle";

/** UTC+2 all year. The greeting and date use this, not the device clock. */
const TIMEZONE = "Africa/Johannesburg";

function greetingAt(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "numeric", hour12: false }).format(now)
  );
  if (hour < 12) return "Morning";
  if (hour < 18) return "Afternoon";
  return "Evening";
}

export function HomeGreetingBar({
  me,
  members,
  nowIso,
}: {
  me: HouseholdMember;
  /** Everyone else in the household. */
  members: HouseholdMember[];
  /**
   * The server's instant. Reading the clock here instead lets the server and
   * client land either side of an hour and disagree, which React throws away
   * the whole tree over.
   */
  nowIso: string;
}) {
  const now = new Date(nowIso);
  const firstName = me.name.trim().split(/\s+/)[0] || "there";
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);

  return (
    <div className="flex items-start justify-between gap-4 px-0.5">
      <div className="min-w-0">
        <h1 className="text-[2rem] font-semibold leading-9 tracking-tight">
          {greetingAt(now)}, {firstName}
        </h1>
        <p className="mt-1 text-[0.95rem] text-muted-foreground">{date}</p>
      </div>
      <div className="flex shrink-0 gap-1.5">
        {[me, ...members.slice(0, 3)].map((m) => (
          <AvatarCircle key={m.id} userId={m.id} name={m.name} size={40} />
        ))}
      </div>
    </div>
  );
}
