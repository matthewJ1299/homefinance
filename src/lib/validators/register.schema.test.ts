import { describe, expect, it } from "vitest";
import { registerHouseholdSchema, registerWithInviteSchema } from "./register.schema";

const person = {
  name: " Ana ",
  email: "  Ana@Example.COM ",
  password: "correct horse",
  confirmPassword: "correct horse",
};

describe("register schemas", () => {
  it("normalises the email and name", () => {
    const parsed = registerWithInviteSchema.parse(person);
    expect(parsed.email).toBe("ana@example.com");
    expect(parsed.name).toBe("Ana");
  });

  it("needs a household name only for a new house", () => {
    expect(registerHouseholdSchema.safeParse(person).success).toBe(false);
    expect(registerHouseholdSchema.safeParse({ ...person, householdName: "Us" }).success).toBe(true);
  });

  it("rejects passwords that differ", () => {
    const result = registerWithInviteSchema.safeParse({ ...person, confirmPassword: "other" });
    expect(result.error?.issues[0]?.message).toBe("The two passwords don't match");
  });

  it("caps the password at what bcrypt reads, counted in bytes", () => {
    const ok = (password: string) =>
      registerWithInviteSchema.safeParse({ ...person, password, confirmPassword: password }).success;
    expect(ok("a".repeat(72))).toBe(true);
    expect(ok("a".repeat(73))).toBe(false);
    expect(ok("é".repeat(37))).toBe(false);
    expect(ok("a".repeat(9))).toBe(false);
  });
});
