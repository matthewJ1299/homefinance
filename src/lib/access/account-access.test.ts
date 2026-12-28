import { describe, expect, it } from "vitest";
import { resolveAccess, toAccessStatus, toHouseholdRole } from "./account-access";

describe("resolveAccess", () => {
  it("lets an active person in an active house in", () => {
    expect(
      resolveAccess({ accountStatus: "active", householdStatus: "active", isSuperAdmin: false })
    ).toBe("active");
  });

  it.each(["pending", "rejected", "suspended"] as const)("blocks a %s house", (householdStatus) => {
    expect(
      resolveAccess({ accountStatus: "active", householdStatus, isSuperAdmin: false })
    ).toBe(householdStatus);
  });

  it.each(["pending", "rejected", "suspended"] as const)(
    "blocks a %s person in an active house, super-admin or not",
    (accountStatus) => {
      for (const isSuperAdmin of [true, false]) {
        expect(resolveAccess({ accountStatus, householdStatus: "active", isSuperAdmin })).toBe(
          accountStatus
        );
      }
    }
  );

  it("does not let a super-admin lock themselves out by suspending their own house", () => {
    expect(
      resolveAccess({ accountStatus: "active", householdStatus: "suspended", isSuperAdmin: true })
    ).toBe("active");
  });
});

describe("parsing", () => {
  it("fails closed on an unknown status or role", () => {
    expect(toAccessStatus("something-new")).toBe("suspended");
    expect(toAccessStatus(null)).toBe("suspended");
    expect(toHouseholdRole("admin")).toBe("member");
  });
});
