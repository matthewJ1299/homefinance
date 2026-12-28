import type { HouseholdMember } from "@/lib/types/household-member";

/** Matches the `.person-N` blocks in globals.css. */
export const PERSON_TONES = 6;

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * The class that gives someone their colour.
 *
 * By place in the household rather than by name: hashing put both people in a
 * two-person house on the same green. Someone outside it (the admin area, a
 * member who has left) falls back to a colour from their name.
 */
export function personToneClass(
  household: readonly HouseholdMember[],
  person: { id?: number; name?: string }
): string {
  const ordered = [...household].sort((a, b) => a.id - b.id);
  let index = person.id != null ? ordered.findIndex((m) => m.id === person.id) : -1;
  if (index < 0 && person.name) index = ordered.findIndex((m) => m.name === person.name);
  return `person-${(index >= 0 ? index : hash(person.name ?? "")) % PERSON_TONES}`;
}
