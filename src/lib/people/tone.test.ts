import { describe, expect, it } from "vitest";
import { personToneClass } from "./tone";

const house = [
  { id: 9, name: "Sydney" },
  { id: 4, name: "Matt" },
];

describe("personToneClass", () => {
  it("gives everyone in a house a different colour, whatever order they arrive in", () => {
    expect(personToneClass(house, { id: 4 })).toBe("person-0");
    expect(personToneClass(house, { id: 9 })).toBe("person-1");
    expect(personToneClass([...house].reverse(), { id: 9 })).toBe("person-1");
  });

  it("finds someone by name when there is no id", () => {
    expect(personToneClass(house, { name: "Sydney" })).toBe("person-1");
  });

  it("still colours someone who is not in the house, and always the same way", () => {
    const tone = personToneClass(house, { name: "Lerato" });
    expect(tone).toMatch(/^person-[0-5]$/);
    expect(personToneClass([], { name: "Lerato" })).toBe(tone);
  });
});
