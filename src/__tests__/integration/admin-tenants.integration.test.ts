/**
 * Admin handling of houses and people against real Postgres: the locks, the
 * composite tenant keys and the audit rows are what the unit fakes can't show.
 *
 * Requires DATABASE_URL and a migrated, seeded DB. Creates its own houses and
 * people and removes them after; the seeded super-admin is demoted only inside
 * one test, which always puts them back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const HAS_DB = Boolean(process.env.DATABASE_URL);
const TAG = `__admin_test_${Date.now()}`;

describe.runIf(HAS_DB)("admin tenants", () => {
  let db: typeof import("@/lib/db");
  let houseSvc: import("@/lib/services/admin/admin-household.service").AdminHouseholdService;
  let userSvc: import("@/lib/services/admin/admin-user.service").AdminUserService;
  let runCtx: typeof import("@/lib/db/request-context").runWithRequestContext;
  let actor: number;
  const houseIds: number[] = [];
  let seq = 0;

  async function house(status = "active"): Promise<number> {
    const row = await db.get<{ id: number }>(
      "INSERT INTO households (name, approval_status) VALUES (?, ?) RETURNING id",
      [`${TAG} ${++seq}`, status]
    );
    houseIds.push(row!.id);
    return row!.id;
  }

  async function person(
    householdId: number,
    over: { role?: string; status?: string; superAdmin?: boolean } = {}
  ): Promise<number> {
    const row = await db.get<{ id: number }>(
      `INSERT INTO users (name, email, password_hash, household_id, household_role, account_status, is_super_admin)
       VALUES (?, ?, 'x', ?, ?, ?, ?) RETURNING id`,
      [
        `${TAG} person ${++seq}`,
        `${TAG}.${seq}@test.local`,
        householdId,
        over.role ?? "member",
        over.status ?? "active",
        over.superAdmin ?? false,
      ]
    );
    return row!.id;
  }

  const readUser = (id: number) =>
    db.get<{
      household_id: number;
      account_status: string;
      household_role: string;
      is_super_admin: boolean;
    }>(
      "SELECT household_id, account_status, household_role, is_super_admin FROM users WHERE id = ?",
      [id]
    );
  const readStatus = async (id: number) =>
    (
      await db.get<{ approval_status: string }>(
        "SELECT approval_status FROM households WHERE id = ?",
        [id]
      )
    )?.approval_status;
  const audits = (column: "household_id" | "target_user_id", id: number) =>
    db.all<{ action: string; actor_user_id: number; detail: string }>(
      `SELECT action, actor_user_id, detail FROM admin_audit_log WHERE ${column} = ? ORDER BY id`,
      [id]
    );
  const enabledKeys = async (id: number) =>
    (
      await db.all<{ feature_key: string }>(
        "SELECT feature_key FROM household_features WHERE household_id = ? AND enabled ORDER BY 1",
        [id]
      )
    ).map((r) => r.feature_key);
  /** Each concurrent caller needs its own async context, as each request has. */
  const asRequest = <T>(fn: () => Promise<T>) => runCtx({}, fn);

  beforeAll(async () => {
    db = await import("@/lib/db");
    runCtx = (await import("@/lib/db/request-context")).runWithRequestContext;
    const { AdminHouseholdService } = await import("@/lib/services/admin/admin-household.service");
    const { AdminUserService } = await import("@/lib/services/admin/admin-user.service");
    houseSvc = new AdminHouseholdService();
    userSvc = new AdminUserService();
    await db.initDb();
    const home = await house();
    actor = await person(home, { role: "owner", superAdmin: true });
  });

  afterAll(async () => {
    if (houseIds.length === 0) return;
    const inHouses = `(${houseIds.join(",")})`;
    const inUsers = `(SELECT id FROM users WHERE household_id IN ${inHouses})`;
    await db.run(
      `DELETE FROM admin_audit_log WHERE household_id IN ${inHouses}
          OR actor_user_id IN ${inUsers} OR target_user_id IN ${inUsers}`
    );
    for (const table of [
      "household_invites",
      "household_features",
      "income",
      "notes",
      "calendar_categories",
      "categories",
      "split_groups",
      "users",
    ]) {
      await db.run(`DELETE FROM ${table} WHERE household_id IN ${inHouses}`);
    }
    await db.run(`DELETE FROM households WHERE id IN ${inHouses}`);
  });

  it("approves a house, grants core features once, and records it", async () => {
    const id = await house("pending");
    await person(id, { role: "owner" });
    await houseSvc.setStatus(actor, id, "active");
    expect(await readStatus(id)).toBe("active");
    expect(await enabledKeys(id)).toEqual(["goals", "mortgage"]);

    await houseSvc.setEntitlements(actor, {
      householdId: id,
      enabledFeatures: ["goals"],
      aiTier: "free",
    });
    await houseSvc.setStatus(actor, id, "suspended");
    await houseSvc.setStatus(actor, id, "active");
    expect(await enabledKeys(id)).toEqual(["goals"]);

    const log = await audits("household_id", id);
    expect(log.map((l) => l.detail)).toEqual([
      "House approved",
      "Turned off Mortgage",
      "House suspended",
      "House reinstated",
    ]);
    expect(log.every((l) => l.actor_user_id === actor)).toBe(true);
  });

  it("can approve a house that was rejected by mistake", async () => {
    const id = await house("pending");
    await houseSvc.setStatus(actor, id, "rejected", "  We only take family.  ");
    const { getAdminReportingRepository } = await import("@/lib/repositories");
    const rejected = await getAdminReportingRepository().listHousesForApproval("rejected");
    expect(rejected.find((h) => h.id === id)?.note).toBe("We only take family.");
    await houseSvc.setStatus(actor, id, "active");
    expect(await readStatus(id)).toBe("active");
    expect(await enabledKeys(id)).toEqual(["goals", "mortgage"]);
  });

  it("approves one of two admins deciding the same house at once", async () => {
    const id = await house("pending");
    const results = await Promise.allSettled([
      asRequest(() => houseSvc.setStatus(actor, id, "active")),
      asRequest(() => houseSvc.setStatus(actor, id, "rejected")),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await audits("household_id", id)).toHaveLength(1);
  });

  it("lists a pending person with who invited them, then approves them", async () => {
    const { getAdminReportingRepository } = await import("@/lib/repositories");
    const reporting = getAdminReportingRepository();
    const id = await house();
    const owner = await person(id, { role: "owner" });
    const joiner = await person(id, { status: "pending" });
    await db.run(
      `INSERT INTO household_invites (household_id, token_hash, created_by_user_id, accepted_by_user_id, accepted_at, expires_at)
       VALUES (?, ?, ?, ?, NOW(), NOW() + INTERVAL '1 day')`,
      [id, `${TAG}-queue`, owner, joiner]
    );
    const before = await reporting.countPendingApprovals();
    const row = (await reporting.listPeopleForApproval("pending")).find((p) => p.id === joiner);
    expect(row?.householdId).toBe(id);
    expect(row?.invitedByName).toContain(TAG);

    await userSvc.setStatus(actor, joiner, "active");
    expect((await readUser(joiner))?.account_status).toBe("active");
    expect(await reporting.countPendingApprovals()).toBe(before - 1);
    expect(await audits("target_user_id", joiner)).toEqual([
      { action: "user.status", actor_user_id: actor, detail: "Approved" },
    ]);
  });

  it("keeps one super-admin when two demote each other at the same moment", async () => {
    const id = await house();
    const a = await person(id, { role: "owner", superAdmin: true });
    const b = await person(id, { role: "owner", superAdmin: true });
    const others = await db.all<{ id: number }>(
      "SELECT id FROM users WHERE is_super_admin AND id NOT IN (?, ?)",
      [a, b]
    );
    const ids = others.map((o) => o.id).join(",");
    try {
      await db.run(`UPDATE users SET is_super_admin = FALSE WHERE id IN (${ids})`);
      const results = await Promise.allSettled([
        asRequest(() => userSvc.setSuperAdmin(a, b, false)),
        asRequest(() => userSvc.setSuperAdmin(b, a, false)),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const left = await db.all<{ id: number }>("SELECT id FROM users WHERE is_super_admin");
      expect(left).toHaveLength(1);

      const last = left[0].id;
      await expect(userSvc.setSuperAdmin(last, last, false)).rejects.toThrow(
        /last active super-admin/
      );
    } finally {
      await db.run(`UPDATE users SET is_super_admin = TRUE WHERE id IN (${ids})`);
      await db.run("UPDATE users SET is_super_admin = FALSE WHERE id IN (?, ?)", [a, b]);
    }
  });

  it("keeps an active owner, including when two owners are demoted at once", async () => {
    const id = await house();
    const a = await person(id, { role: "owner" });
    const b = await person(id, { role: "owner" });
    const results = await Promise.allSettled([
      asRequest(() => userSvc.setRole(actor, a, "member")),
      asRequest(() => userSvc.setRole(actor, b, "member")),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const owner = (await readUser(a))?.household_role === "owner" ? a : b;
    await expect(userSvc.setStatus(actor, owner, "suspended")).rejects.toThrow(
      /only active owner/
    );
    expect((await readUser(owner))?.account_status).toBe("active");
  });

  it("refuses to move someone with data, and leaves everything as it was", async () => {
    const from = await house();
    const to = await house();
    await person(from, { role: "owner" });
    await person(to, { role: "owner" });
    const mover = await person(from);
    await db.run(
      "INSERT INTO notes (owner_user_id, household_id, linked_type, linked_id) VALUES (?, ?, 'user', 1)",
      [mover, from]
    );
    await expect(userSvc.move(actor, mover, to)).rejects.toThrow(/can't be moved/);
    expect((await readUser(mover))?.household_id).toBe(from);
    expect(await audits("target_user_id", mover)).toEqual([]);
  });

  it("refuses a move when only an untenanted record names them", async () => {
    const from = await house();
    const to = await house();
    await person(from, { role: "owner" });
    const mover = await person(from);
    await db.run(
      "INSERT INTO split_allocations (expense_id, user_id, amount) SELECT id, ?, 100 FROM expenses LIMIT 1",
      [mover]
    );
    try {
      await expect(userSvc.move(actor, mover, to)).rejects.toThrow(/can't be moved/);
      expect((await readUser(mover))?.household_id).toBe(from);
    } finally {
      await db.run("DELETE FROM split_allocations WHERE user_id = ?", [mover]);
    }
  });

  it("moves someone with no data, even if they joined by invite", async () => {
    const from = await house();
    const to = await house();
    const owner = await person(from, { role: "owner" });
    const mover = await person(from);
    await db.run(
      `INSERT INTO household_invites (household_id, token_hash, created_by_user_id, accepted_by_user_id, accepted_at, expires_at)
       VALUES (?, ?, ?, ?, NOW(), NOW() + INTERVAL '1 day')`,
      [from, `${TAG}-move`, owner, mover]
    );
    await userSvc.move(actor, mover, to);
    const moved = await readUser(mover);
    expect(moved?.household_id).toBe(to);
    // Nobody else was there, so they run it.
    expect(moved?.household_role).toBe("owner");
    expect((await audits("target_user_id", mover)).map((a) => a.action)).toEqual([
      "user.move",
      "user.move",
    ]);
  });

  it("refuses a house or person that isn't there", async () => {
    const id = await house();
    const mover = await person(id);
    await expect(userSvc.move(actor, mover, 2_000_000_000)).rejects.toThrow(/no longer exists/);
    await expect(userSvc.setStatus(actor, 2_000_000_000, "active")).rejects.toThrow(
      /no longer exists/
    );
    await expect(houseSvc.rename(actor, 2_000_000_000, "x")).rejects.toThrow(/no longer exists/);
  });

  it("creates a house and owner whose generated password works, and logs neither", async () => {
    const bcrypt = (await import("bcryptjs")).default;
    const email = `${TAG}.owner@test.local`;
    const created = await userSvc.createHouseWithOwner(actor, {
      householdName: `${TAG} made`,
      ownerName: "Made Owner",
      ownerEmail: email,
      ownerPassword: null,
    });
    houseIds.push(created.householdId);
    const row = await db.get<{ password_hash: string; must_change_password: boolean }>(
      "SELECT password_hash, must_change_password FROM users WHERE id = ?",
      [created.userId]
    );
    expect(await bcrypt.compare(created.tempPassword!, row!.password_hash)).toBe(true);
    expect(row!.must_change_password).toBe(true);
    const log = await audits("household_id", created.householdId);
    expect(log.map((l) => l.action)).toEqual(["household.create", "user.create"]);
    expect(JSON.stringify(log)).not.toContain(created.tempPassword!);

    await expect(
      userSvc.createUserInHouse(actor, {
        householdId: created.householdId,
        name: "Again",
        email: email.toUpperCase(),
        password: null,
        householdRole: "member",
      })
    ).rejects.toThrow(/already has an account/);
  });
});
