import { describe, expect, it } from "vitest";
import { passwordStamp } from "./password-stamp";

describe("passwordStamp", () => {
  it("is stable for one hash and different for another", () => {
    expect(passwordStamp("$2a$12$one")).toBe(passwordStamp("$2a$12$one"));
    expect(passwordStamp("$2a$12$one")).not.toBe(passwordStamp("$2a$12$two"));
  });

  it("does not contain the hash", () => {
    expect(passwordStamp("$2a$12$one")).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});
