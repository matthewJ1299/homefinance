import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "member" as "owner" | "member",
  rename: vi.fn(async () => {}),
  createInvite: vi.fn(async () => 1),
  listInvites: vi.fn(async (): Promise<unknown[]> => []),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "7", householdId: "1", householdRole: mocks.role } }),
}));
vi.mock("@/lib/repositories", () => ({
  getHouseholdRepository: () => ({ rename: mocks.rename }),
  getHouseholdInviteRepository: () => ({
    create: mocks.createInvite,
    listForCurrentHousehold: mocks.listInvites,
    revoke: async () => false,
  }),
}));

import { renameHousehold } from "./household.actions";
import { createHouseholdInvite, revokeHouseholdInvite } from "./household-invite.actions";

describe("owner-only household actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = "member";
  });

  it("refuses a member as a rule, not a reportable crash", async () => {
    for (const result of [
      await renameHousehold("New name"),
      await createHouseholdInvite({}),
      await revokeHouseholdInvite(1),
    ]) {
      expect(result).toEqual({ success: false, error: expect.stringContaining("Only an owner") });
    }
    expect(mocks.rename).not.toHaveBeenCalled();
    expect(mocks.createInvite).not.toHaveBeenCalled();
  });

  it("lets an owner rename the house and make an invite", async () => {
    mocks.role = "owner";
    expect(await renameHousehold("  New name ")).toEqual({ success: true });
    expect(mocks.rename).toHaveBeenCalledWith("New name");
    expect(await createHouseholdInvite({})).toMatchObject({
      success: true,
      path: expect.stringMatching(/^\/register\?invite=/),
    });
  });

  it("reports a bad email or a spent invite as a plain error", async () => {
    mocks.role = "owner";
    for (const result of [
      await createHouseholdInvite({ email: "nope" }),
      await revokeHouseholdInvite(5),
      await revokeHouseholdInvite(-1),
    ]) {
      expect(result).toEqual({ success: false, error: expect.any(String) });
    }
  });

  it("marks a database failure as reportable", async () => {
    mocks.role = "owner";
    mocks.listInvites.mockRejectedValueOnce(new Error("connection lost"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect(await createHouseholdInvite({})).toMatchObject({ success: false, reportable: true });
  });
});
