import { afterEach, describe, expect, it, vi } from "vitest";
import { isUniqueViolation, readableError } from "./readable-error";

describe("readableError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("passes on words a service wrote for people", () => {
    expect(readableError(new Error("You only owe R 10."), "x")).toBe("You only owe R 10.");
  });

  it("hides database and programming errors", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = Object.assign(new Error('violates constraint "expenses_fk"'), { code: "23503" });
    expect(readableError(db, "Try again.")).toBe("Try again.");
    expect(readableError(new TypeError("undefined is not a function"), "Try again.")).toBe("Try again.");
    expect(readableError("nope", "Try again.")).toBe("Try again.");
  });

  it("knows a duplicate from anything else", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation(new Error("unique"))).toBe(false);
  });
});
