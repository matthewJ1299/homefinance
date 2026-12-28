import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const tx = vi.hoisted(() => ({ open: false, rolledBack: false }));

vi.mock("@/lib/db", () => ({
  withTransaction: async (fn: () => Promise<unknown>) => {
    tx.open = true;
    try {
      return await fn();
    } catch (err) {
      tx.rolledBack = true;
      throw err;
    } finally {
      tx.open = false;
    }
  },
}));
vi.mock("@/lib/db/bootstrap-household-defaults", () => ({
  bootstrapHouseholdDefaults: vi.fn(async () => undefined),
}));

import { getRequestContext } from "@/lib/db/request-context";
import { hashInviteToken } from "@/lib/access/invite-token";
import {
  MAX_PENDING_HOUSEHOLDS,
  REGISTRATION_ERRORS,
  RegistrationService,
} from "./registration.service";

const person = { name: "Ana", email: "ana@example.com", password: "correct horse" };

function setup() {
  const users = {
    emailExists: vi.fn(async () => false),
    findActiveSuperAdmins: vi.fn(async () => [
      { id: 1, householdId: 10 },
      { id: 2, householdId: 20 },
    ]),
  };
  const adminUsers = {
    createUser: vi.fn(async (_input: { passwordHash: string }) => {
      expect(tx.open).toBe(true);
      return 77;
    }),
  };
  const households = {
    listHouseholds: vi.fn(async () => [] as { approvalStatus: string }[]),
    createHousehold: vi.fn(async () => 5),
  };
  const invites = {
    findOpenByTokenHash: vi.fn(async (hash: string) =>
      hash === hashInviteToken("good")
        ? { id: 9, householdId: 3, householdName: "The Smiths", email: null as string | null }
        : null
    ),
    markAccepted: vi.fn(async () => true),
  };
  const sendToUser = vi.fn(async (_id: number, _payload: unknown) => ({ sent: 1, failed: 0 }));
  const sender = vi.fn((): { sendToUser: typeof sendToUser } | null => ({ sendToUser }));
  const service = new RegistrationService(
    users as never,
    adminUsers as never,
    households as never,
    invites as never,
    sender
  );
  return { users, adminUsers, households, invites, sendToUser, sender, service };
}

beforeEach(() => {
  tx.rolledBack = false;
  vi.spyOn(bcrypt, "hash").mockImplementation((async () => {
    expect(tx.open).toBe(false);
    return "hashed";
  }) as never);
});

describe("registerPendingHousehold", () => {
  it("creates a pending house with an active owner", async () => {
    const t = setup();
    const result = await t.service.registerPendingHousehold({ ...person, householdName: "Us" });
    expect(result.success).toBe(true);
    expect(t.households.createHousehold).toHaveBeenCalledWith("Us", "pending");
    expect(t.adminUsers.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ householdId: 5, accountStatus: "active", householdRole: "owner" })
    );
  });

  it("refuses once too many houses are waiting", async () => {
    const t = setup();
    const pending = Array.from({ length: MAX_PENDING_HOUSEHOLDS }, () => ({
      approvalStatus: "pending",
    }));
    t.households.listHouseholds.mockResolvedValue([...pending.slice(1), { approvalStatus: "active" }]);
    expect(
      (await t.service.registerPendingHousehold({ ...person, householdName: "Us" })).success
    ).toBe(true);
    t.households.listHouseholds.mockResolvedValue(pending);
    expect(await t.service.registerPendingHousehold({ ...person, householdName: "Us" })).toEqual({
      success: false,
      error: REGISTRATION_ERRORS.tooManyPending,
    });
  });

  it("turns a lost email race into the friendly message, and rethrows anything else", async () => {
    const t = setup();
    t.adminUsers.createUser.mockRejectedValueOnce(
      Object.assign(new Error("dup"), { code: "23505", constraint: "users_email_unique" })
    );
    expect(await t.service.registerPendingHousehold({ ...person, householdName: "Us" })).toEqual({
      success: false,
      error: REGISTRATION_ERRORS.duplicateEmail,
    });
    t.adminUsers.createUser.mockRejectedValueOnce(new Error("connection lost"));
    await expect(
      t.service.registerPendingHousehold({ ...person, householdName: "Us" })
    ).rejects.toThrow("connection lost");
  });
});

describe("joinByInvite", () => {
  it("creates a pending member and spends the invite", async () => {
    const t = setup();
    const result = await t.service.joinByInvite({ ...person, token: "good" });
    expect(result).toEqual({
      success: true,
      registration: { personName: "Ana", householdName: "The Smiths", kind: "join" },
    });
    expect(t.adminUsers.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ householdId: 3, accountStatus: "pending", householdRole: "member" })
    );
    expect(t.invites.markAccepted).toHaveBeenCalledWith(9, 77);
    expect(t.households.createHousehold).not.toHaveBeenCalled();
  });

  it("rolls back when someone else spent the invite first", async () => {
    const t = setup();
    t.invites.markAccepted.mockResolvedValue(false);
    expect(await t.service.joinByInvite({ ...person, token: "good" })).toEqual({
      success: false,
      error: REGISTRATION_ERRORS.inviteUnusable,
    });
    expect(tx.rolledBack).toBe(true);
  });

  it("refuses an unknown token without creating anything", async () => {
    const t = setup();
    expect((await t.service.joinByInvite({ ...person, token: "bad" })).success).toBe(false);
    expect(t.adminUsers.createUser).not.toHaveBeenCalled();
    expect(t.households.createHousehold).not.toHaveBeenCalled();
  });

  it("matches a bound email whatever its case", async () => {
    const t = setup();
    const bound = { id: 9, householdId: 3, householdName: "The Smiths", email: "Ana@Example.com" };
    t.invites.findOpenByTokenHash.mockResolvedValue(bound);
    expect((await t.service.joinByInvite({ ...person, token: "good" })).success).toBe(true);
    t.invites.findOpenByTokenHash.mockResolvedValue({ ...bound, email: "bob@example.com" });
    expect(await t.service.joinByInvite({ ...person, token: "good" })).toEqual({
      success: false,
      error: REGISTRATION_ERRORS.inviteOtherEmail,
    });
  });
});

describe("notifySuperAdmins", () => {
  const registration = { personName: "Ana", householdName: "Us", kind: "new_house" as const };

  it("sends to each admin inside that admin's own household", async () => {
    const t = setup();
    const seen: unknown[] = [];
    t.sendToUser.mockImplementation(async (id) => {
      seen.push([id, getRequestContext()?.householdId]);
      if (id === 1) throw new Error("push service down");
      return { sent: 1, failed: 0 };
    });
    await t.service.notifySuperAdmins(registration);
    expect(seen).toEqual([[1, 10], [2, 20]]);
    expect(t.sendToUser.mock.calls[0]![1]).toMatchObject({ kind: "admin", url: "/admin" });
  });

  it("does nothing without VAPID keys and never throws", async () => {
    const t = setup();
    t.sender.mockReturnValueOnce(null);
    await t.service.notifySuperAdmins(registration);
    expect(t.users.findActiveSuperAdmins).not.toHaveBeenCalled();
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    t.sender.mockImplementationOnce(() => {
      throw new Error("bad key");
    });
    await expect(t.service.notifySuperAdmins(registration)).resolves.toBeUndefined();
  });
});
