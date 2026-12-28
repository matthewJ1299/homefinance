/**
 * Registration against a real database: what gets created, and that an invite
 * makes at most one person however it is replayed or raced.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { all, get, initDb, run } from "@/lib/db";
import { runWithRequestContext } from "@/lib/db/request-context";
import { generateInviteToken, hashInviteToken } from "@/lib/access/invite-token";
import { getUserRepository } from "@/lib/repositories";
import { REGISTRATION_ERRORS, RegistrationService } from "@/lib/services/registration.service";

const RUN = `reg-it-${Date.now()}`;
const password = "RegisterPass1!";
const email = (who: string) => `${who}.${RUN}@example.test`;

describe.runIf(Boolean(process.env.DATABASE_URL))("registration", () => {
  const service = new RegistrationService();
  let houseId: number;

  async function invite(
    options: { email?: string; expired?: boolean; revoked?: boolean } = {}
  ): Promise<string> {
    const token = generateInviteToken();
    await run(
      `INSERT INTO household_invites (household_id, token_hash, email, expires_at, revoked_at)
       VALUES (?, ?, ?, NOW() + ?::interval, ${options.revoked ? "NOW()" : "NULL"})`,
      [houseId, hashInviteToken(token), options.email ?? null, options.expired ? "-1 hour" : "7 days"]
    );
    return token;
  }

  // Each call gets its own async scope, as Next gives every request. Without one,
  // Node 22 lets concurrent calls share a transaction's connection.
  const join = (token: string, address: string) =>
    runWithRequestContext({}, () =>
      service.joinByInvite({ token, name: "Joiner", email: address, password })
    );

  beforeAll(async () => {
    await initDb();
    const row = await get<{ id: number }>(
      "INSERT INTO households (name, approval_status) VALUES (?, 'active') RETURNING id",
      [`${RUN} house`]
    );
    houseId = row!.id;
  });

  afterAll(async () => {
    const houses = await all<{ id: number }>("SELECT id FROM households WHERE name LIKE ?", [
      `${RUN}%`,
    ]);
    for (const { id } of houses) {
      for (const table of ["household_invites", "calendar_categories", "categories", "split_groups", "users"]) {
        await run(`DELETE FROM ${table} WHERE household_id = ?`, [id]);
      }
      await run("DELETE FROM households WHERE id = ?", [id]);
    }
  });

  it("creates a pending house with an active owner and its defaults", async () => {
    const result = await service.registerPendingHousehold({
      householdName: `${RUN} new`,
      name: "Owner",
      email: email("owner"),
      password,
    });
    expect(result.success).toBe(true);
    const row = await get<Record<string, unknown>>(
      `SELECT h.approval_status, u.account_status, u.household_role,
              (SELECT COUNT(*)::int FROM categories c WHERE c.household_id = h.id) AS categories
         FROM users u JOIN households h ON h.id = u.household_id WHERE u.email = ?`,
      [email("owner")]
    );
    expect(row).toMatchObject({
      approval_status: "pending",
      account_status: "active",
      household_role: "owner",
    });
    expect(row!.categories).toBeGreaterThan(0);
  });

  it("joins as a pending member, once", async () => {
    const token = await invite({ email: email("joiner") });
    expect((await join(token, email("JOINER"))).success).toBe(true);
    const user = await get<{ id: number }>(
      `SELECT id, household_id, account_status, household_role FROM users WHERE email = ?`,
      [email("joiner")]
    );
    expect(user).toMatchObject({
      household_id: houseId,
      account_status: "pending",
      household_role: "member",
    });
    const spent = await get<{ accepted_by_user_id: number }>(
      "SELECT accepted_by_user_id FROM household_invites WHERE token_hash = ?",
      [hashInviteToken(token)]
    );
    expect(spent?.accepted_by_user_id).toBe(user!.id);
    expect(await join(token, email("second"))).toEqual({
      success: false,
      error: REGISTRATION_ERRORS.inviteUnusable,
    });
  });

  it("refuses expired, revoked and unknown tokens, and another person's invite", async () => {
    const before = await countUsersAndHouses();
    const unusable = { success: false, error: REGISTRATION_ERRORS.inviteUnusable };
    expect(await join(await invite({ expired: true }), email("late"))).toEqual(unusable);
    expect(await join(await invite({ revoked: true }), email("revoked"))).toEqual(unusable);
    expect(await join(generateInviteToken(), email("unknown"))).toEqual(unusable);
    expect(await join(await invite({ email: email("bob") }), email("mallory"))).toEqual({
      success: false,
      error: REGISTRATION_ERRORS.inviteOtherEmail,
    });
    expect(await countUsersAndHouses()).toEqual(before);
  });

  it("makes exactly one person when one invite is redeemed twice at once", async () => {
    const token = await invite();
    const results = await Promise.all([
      join(token, email("racer-a")),
      join(token, email("racer-b")),
    ]);
    expect(results.filter((r) => r.success)).toHaveLength(1);
    expect(results).toContainEqual({ success: false, error: REGISTRATION_ERRORS.inviteUnusable });
    const rows = await all("SELECT id FROM users WHERE email LIKE ?", [`racer-%${RUN}%`]);
    expect(rows).toHaveLength(1);
  });

  it("gives the friendly message when two people race for one email", async () => {
    const [a, b] = [await invite(), await invite()];
    const results = await Promise.all([join(a, email("same")), join(b, email("same"))]);
    expect(results.filter((r) => r.success)).toHaveLength(1);
    expect(results).toContainEqual({ success: false, error: REGISTRATION_ERRORS.duplicateEmail });
  });

  it("finds active super-admins with no tenant context", async () => {
    await run(
      `INSERT INTO users (name, email, password_hash, household_id, is_super_admin, account_status)
       VALUES ('A', ?, 'x', ?, true, 'active'), ('S', ?, 'x', ?, true, 'suspended')`,
      [email("admin"), houseId, email("suspended-admin"), houseId]
    );
    const ours = (await getUserRepository().findActiveSuperAdmins()).filter(
      (a) => a.householdId === houseId
    );
    expect(ours).toHaveLength(1);
  });

  function countUsersAndHouses() {
    return get(
      "SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM households) AS houses"
    );
  }
});
