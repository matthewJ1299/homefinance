"use client";

import { usePersonTone } from "@/components/people/people-context";
import { cn } from "@/lib/utils";

function computeInitials(name: string | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/g).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export interface AvatarCircleProps {
  name?: string;
  /** Pass it where known: two people can share a name. */
  userId?: number;
  size?: number; // px
  className?: string;
}

/** A person, by initials, in the colour they have everywhere else. */
export function AvatarCircle({ name, userId, size = 32, className }: AvatarCircleProps) {
  const toneOf = usePersonTone();
  return (
    <div
      role="img"
      aria-label={name ?? "Someone"}
      className={cn(
        "flex shrink-0 select-none items-center justify-center bg-person-surface font-semibold text-person-text",
        toneOf({ id: userId, name }),
        className
      )}
      style={{ width: size, height: size, borderRadius: size * 0.35, fontSize: size * 0.4 }}
    >
      <span className="leading-none">{computeInitials(name)}</span>
    </div>
  );
}
