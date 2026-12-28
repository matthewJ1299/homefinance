import { describe, expect, it } from "vitest";
import { parseStatedBalance } from "./balance-gap";

describe("parseStatedBalance", () => {
  it("reads rand the way people type them", () => {
    expect(parseStatedBalance("12 345,67", "bank")).toBe(1_234_567);
    expect(parseStatedBalance("0", "savings")).toBe(0);
    expect(parseStatedBalance("-250", "bank")).toBe(-25_000);
  });

  it("treats a credit figure as money owed", () => {
    expect(parseStatedBalance("900", "credit")).toBe(-90_000);
    expect(parseStatedBalance("0", "credit")).toBe(0);
  });

  it("says nothing when nothing sensible was typed", () => {
    expect(parseStatedBalance("", "bank")).toBeNull();
    expect(parseStatedBalance("abc", "bank")).toBeNull();
  });
});
