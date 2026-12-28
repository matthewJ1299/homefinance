import { describe, expect, it } from "vitest";
import { eventPictureFor, listPictureFor } from "./match";

describe("picture matching", () => {
  it.each([
    ["Groceries", "groceries"],
    ["Weekend errands", "tools"],
    ["Gift ideas", "gifts"],
    ["Packing for Knysna", "travel"],
    ["Books", null],
  ])("list %s -> %s", (name, picture) => expect(listPictureFor(name)).toBe(picture));

  it.each([
    ["Family braai", "braai"],
    ["Car service", "car"],
    ["Medical check-up", "health"],
    ["Collect scarf", null],
    ["Sprint planning", null],
  ])("event %s -> %s", (name, picture) => expect(eventPictureFor(name)).toBe(picture));
});
