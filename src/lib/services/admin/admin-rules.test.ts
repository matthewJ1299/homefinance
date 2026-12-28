import { describe, expect, it } from "vitest";
import {
  AdminRuleError,
  assertOwnerRemains,
  assertStillAdmin,
  assertSuperAdminRemains,
  requireTransition,
  transitionsFrom,
  type AccessPerson,
} from "./admin-rules";

const person = (id: number, over: Partial<AccessPerson> = {}): AccessPerson => ({
  id,
  householdId: 1,
  isSuperAdmin: false,
  accountStatus: "active",
  householdRole: "member",
  ...over,
});

describe("transitions", () => {
  it("offers only the changes that make sense from each status", () => {
    expect(transitionsFrom("pending").map((t) => t.to)).toEqual(["active", "rejected"]);
    expect(transitionsFrom("active").map((t) => t.to)).toEqual(["suspended"]);
    expect(transitionsFrom("suspended").map((t) => t.to)).toEqual(["active"]);
    expect(transitionsFrom("rejected").map((t) => t.to)).toEqual(["active"]);
  });

  it("refuses the rest, including a repeat of the current status", () => {
    expect(() => requireTransition("Smith", "active", "rejected")).toThrow(AdminRuleError);
    expect(() => requireTransition("Smith", "active", "pending")).toThrow(AdminRuleError);
    expect(() => requireTransition("Smith", "active", "active")).toThrow("Smith is already active.");
  });
});

describe("super-admin rules", () => {
  it("does not count a suspended super-admin", () => {
    const suspended = person(1, { isSuperAdmin: true, accountStatus: "suspended" });
    expect(() => assertSuperAdminRemains([suspended, person(2)])).toThrow(/last active super-admin/);
    expect(() => assertStillAdmin([suspended], 1)).toThrow(AdminRuleError);
    expect(() =>
      assertSuperAdminRemains([suspended, person(2, { isSuperAdmin: true })])
    ).not.toThrow();
  });
});

describe("assertOwnerRemains", () => {
  const owner = person(1, { householdRole: "owner" });
  const member = person(2);
  const check = (before: AccessPerson[], after: AccessPerson[]) => () =>
    assertOwnerRemains(before, after, 1, "needs an owner");

  it("refuses losing the last owner while someone else is active", () => {
    expect(check([owner, member], [{ ...owner, householdRole: "member" }, member])).toThrow(
      "needs an owner"
    );
    expect(check([owner, member], [{ ...owner, accountStatus: "suspended" }, member])).toThrow();
    expect(check([owner, member], [{ ...owner, householdId: 2 }, member])).toThrow();
  });

  it("allows it when nobody else is active", () => {
    const gone = person(2, { accountStatus: "suspended" });
    expect(check([owner, gone], [{ ...owner, accountStatus: "suspended" }, gone])).not.toThrow();
  });

  it("refuses letting a member back in before any owner", () => {
    const outOwner = person(1, { householdRole: "owner", accountStatus: "suspended" });
    const outMember = person(2, { accountStatus: "suspended" });
    expect(check([outOwner, outMember], [outOwner, person(2)])).toThrow();
    expect(check([outOwner, outMember], [owner, outMember])).not.toThrow();
  });

  it("lets a house that already has no owner lose people", () => {
    expect(
      check([member, person(3)], [person(2, { accountStatus: "suspended" }), person(3)])
    ).not.toThrow();
  });
});
