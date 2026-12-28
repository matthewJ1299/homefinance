import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccessStatus } from "@/lib/access/account-access";
import type { AdminUserSummary } from "@/lib/repositories/interfaces/admin-user.repository";

vi.mock("@/lib/db", () => ({ withTransaction: (fn: () => Promise<unknown>) => fn() }));

const { AdminHouseholdService } = await import("./admin-household.service");
const { AdminUserService } = await import("./admin-user.service");

const ADMIN = 1;

const user = (id: number, over: Partial<AdminUserSummary> = {}): AdminUserSummary => ({
  id,
  name: `User ${id}`,
  email: `u${id}@x.test`,
  householdId: 10,
  isSuperAdmin: false,
  accountStatus: "active",
  householdRole: "member",
  mustChangePassword: false,
  twoFactorEnabled: false,
  createdAt: "2026-01-01",
  ...over,
});

function setup(
  people: AdminUserSummary[],
  house: { status?: AccessStatus; hasRows?: boolean } = {}
) {
  const audit = { record: vi.fn(async () => {}), listRecent: vi.fn() };
  const households = {
    lockHousehold: vi.fn(async (id: number) =>
      id > 100 ? null : { id, name: `House ${id}`, approvalStatus: house.status ?? "active" }
    ),
    hasFeatureRows: vi.fn(async () => house.hasRows ?? false),
    setApprovalStatus: vi.fn(async () => {}),
    grantCoreFeatures: vi.fn(async () => {}),
    renameHousehold: vi.fn(async () => {}),
    createHousehold: vi.fn(async () => 11),
    getAiTier: vi.fn(async () => "free"),
    setAiTier: vi.fn(async () => {}),
  };
  const features = {
    listEnabledKeys: vi.fn(async () => ["goals"]),
    setEnabled: vi.fn(async () => {}),
  };
  const users = {
    getUser: vi.fn(async (id: number) => people.find((p) => p.id === id) ?? null),
    lockPeople: vi.fn(async (ids: number[]) =>
      people.filter((p) => p.isSuperAdmin || ids.includes(p.householdId))
    ),
    createUser: vi.fn(async (_input: { householdRole?: string; passwordHash: string }) => 99),
    setAccountStatus: vi.fn(async () => {}),
    setHouseholdRole: vi.fn(async () => {}),
    setUserSuperAdmin: vi.fn(async () => {}),
    hasLooseRecords: vi.fn(async () => false),
    moveUserToHousehold: vi.fn(async () => {}),
  };
  const accounts = { emailExists: vi.fn(async () => false) };
  const passwords = { adminResetPassword: vi.fn(async () => "temp-secret") };
  const houseService = new AdminHouseholdService(
    households as never,
    features as never,
    audit as never,
    async () => {}
  );
  const userService = new AdminUserService(
    users as never,
    households as never,
    audit as never,
    accounts as never,
    passwords as never,
    houseService
  );
  return { audit, households, features, users, accounts, houseService, userService };
}

const admin = user(ADMIN, { isSuperAdmin: true, householdRole: "owner", householdId: 20 });

beforeEach(() => vi.clearAllMocks());

describe("AdminHouseholdService", () => {
  it("grants core features on a first approval and records it", async () => {
    const t = setup([admin], { status: "pending" });
    await t.houseService.setStatus(ADMIN, 10, "active");
    expect(t.households.grantCoreFeatures).toHaveBeenCalledWith(10, ADMIN);
    expect(t.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "household.status", householdId: 10 })
    );
  });

  it("leaves features alone when reinstating, or when they were already chosen", async () => {
    const suspended = setup([admin], { status: "suspended" });
    await suspended.houseService.setStatus(ADMIN, 10, "active");
    expect(suspended.households.grantCoreFeatures).not.toHaveBeenCalled();

    const chosen = setup([admin], { status: "pending", hasRows: true });
    await chosen.houseService.setStatus(ADMIN, 10, "active");
    expect(chosen.households.grantCoreFeatures).not.toHaveBeenCalled();
  });

  it("refuses a house that does not exist", async () => {
    const t = setup([admin]);
    await expect(t.houseService.rename(ADMIN, 999, "X")).rejects.toThrow(/no longer exists/);
    expect(t.households.renameHousehold).not.toHaveBeenCalled();
  });

  it("records what changed in the entitlements, and nothing when nothing did", async () => {
    const t = setup([admin]);
    await t.houseService.setEntitlements(ADMIN, {
      householdId: 10,
      enabledFeatures: ["mortgage"],
      aiTier: "paid",
    });
    expect(t.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: "Turned on Mortgage. Turned off Goals. AI tier set to paid",
      })
    );
    t.audit.record.mockClear();
    await t.houseService.setEntitlements(ADMIN, {
      householdId: 10,
      enabledFeatures: ["goals"],
      aiTier: "free",
    });
    expect(t.audit.record).not.toHaveBeenCalled();
  });
});

describe("AdminUserService", () => {
  it("won't let an admin suspend or demote themselves", async () => {
    const t = setup([admin, user(2, { isSuperAdmin: true }), user(3, { householdId: 20 })]);
    await expect(t.userService.setStatus(ADMIN, ADMIN, "suspended")).rejects.toThrow(/yourself/);
    await expect(t.userService.setSuperAdmin(ADMIN, ADMIN, false)).rejects.toThrow(/your own/);
    await expect(t.userService.setRole(ADMIN, ADMIN, "member")).rejects.toThrow(/your own/);
    expect(t.users.setAccountStatus).not.toHaveBeenCalled();
    expect(t.users.setUserSuperAdmin).not.toHaveBeenCalled();
    expect(t.audit.record).not.toHaveBeenCalled();
  });

  it("refuses an actor who has lost admin access since the page loaded", async () => {
    const t = setup([user(ADMIN), user(2, { isSuperAdmin: true })]);
    await expect(t.userService.setSuperAdmin(ADMIN, 2, false)).rejects.toThrow(
      /no longer have admin access/
    );
  });

  it("protects the last active owner and says what to do", async () => {
    const t = setup([admin, user(2, { householdRole: "owner" }), user(3)]);
    await expect(t.userService.setStatus(ADMIN, 2, "suspended")).rejects.toThrow(
      /Make someone else an owner first/
    );
    await expect(t.userService.setRole(ADMIN, 2, "member")).rejects.toThrow(/only active owner/);
    await t.userService.setRole(ADMIN, 3, "owner");
    expect(t.users.setHouseholdRole).toHaveBeenCalledWith(3, "owner");
  });

  it("explains a move refused by the tenant keys, without the database's words", async () => {
    const t = setup([admin, user(2, { householdRole: "owner" }), user(4, { householdId: 30 })]);
    t.users.moveUserToHousehold.mockRejectedValueOnce(
      Object.assign(new Error('violates foreign key constraint "expenses_user_id_tenant_fk"'), {
        code: "23503",
      })
    );
    await expect(t.userService.move(ADMIN, 2, 20)).rejects.toThrow(
      /already has transactions, budgets or other records/
    );
  });

  it("makes the first person into an empty house its owner, however they get there", async () => {
    const t = setup([admin, user(2, { householdRole: "owner" })]);
    await t.userService.move(ADMIN, 2, 20);
    expect(t.users.setHouseholdRole).toHaveBeenCalledWith(2, "member");
    t.users.setHouseholdRole.mockClear();
    await t.userService.move(ADMIN, 2, 50);
    expect(t.users.setHouseholdRole).not.toHaveBeenCalled();
    await t.userService.createUserInHouse(ADMIN, {
      householdId: 50,
      name: "New",
      email: "n@x.test",
      password: "chosen-password",
      householdRole: "member",
    });
    expect(t.users.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ householdRole: "owner" })
    );
  });

  it("returns a generated password but keeps it out of the audit log", async () => {
    const t = setup([admin]);
    const { tempPassword } = await t.userService.createHouseWithOwner(ADMIN, {
      householdName: "H",
      ownerName: "O",
      ownerEmail: "o@x.test",
      ownerPassword: null,
    });
    expect(tempPassword?.length).toBeGreaterThanOrEqual(12);
    const reset = await t.userService.resetPassword(ADMIN, ADMIN);
    const logged = JSON.stringify(t.audit.record.mock.calls);
    expect(logged).not.toContain(tempPassword);
    expect(logged).not.toContain(reset);

    const typed = await t.userService.createUserInHouse(ADMIN, {
      householdId: 50,
      name: "New",
      email: "n@x.test",
      password: "chosen-password",
      householdRole: "member",
    });
    expect(typed.tempPassword).toBeNull();
  });

  it("turns a duplicate email that slipped past the check into plain words", async () => {
    const t = setup([admin]);
    t.users.createUser.mockRejectedValueOnce(
      Object.assign(new Error("users_email_unique"), { code: "23505" })
    );
    await expect(
      t.userService.createUserInHouse(ADMIN, {
        householdId: 50,
        name: "New",
        email: "n@x.test",
        password: "chosen-password",
        householdRole: "member",
      })
    ).rejects.toThrow("Someone already has an account with that email address.");
  });
});
