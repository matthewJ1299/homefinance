/**
 * Picks a picture from what something is called.
 *
 * Decoration only. Names are whatever people type, so nothing but a drawing may
 * ever depend on the answer, and no match is a normal result.
 */
const LIST_WORDS = {
  groceries: ["grocer", "food", "shopping", "kos", "inkopies", "supermarket"],
  gifts: ["gift", "present", "birthday", "christmas", "geskenk", "wish"],
  tools: ["errand", "diy", "repair", "fix", "maintenance", "house", "garden", "chore", "todo", "to do"],
  travel: ["pack", "trip", "holiday", "travel", "camp", "vakansie"],
} as const;

const EVENT_WORDS = {
  braai: ["braai", "bbq", "barbecue"],
  cake: ["birthday", "verjaarsdag", "party", "anniversary"],
  health: ["doctor", "dentist", "medical", "check-up", "checkup", "hospital", "vet"],
  sport: ["gym", "run", "parkrun", "rugby", "soccer", "cricket", "swim", "yoga", "tennis", "padel"],
  travel: ["flight", "holiday", "trip", "airport", "camp"],
  car: ["car", "service", "licence", "license", "tyres"],
} as const;

export type ListPicture = keyof typeof LIST_WORDS;
export type EventPicture = keyof typeof EVENT_WORDS;

function match<K extends string>(words: Record<K, readonly string[]>, name: string): K | null {
  const text = name.toLowerCase();
  for (const key of Object.keys(words) as K[]) {
    // From the start of a word, so "car" is not found inside "scarf".
    if (words[key].some((w) => new RegExp(`(^|[^a-z])${w}`).test(text))) return key;
  }
  return null;
}

export const listPictureFor = (name: string): ListPicture | null => match(LIST_WORDS, name);
export const eventPictureFor = (name: string): EventPicture | null => match(EVENT_WORDS, name);
