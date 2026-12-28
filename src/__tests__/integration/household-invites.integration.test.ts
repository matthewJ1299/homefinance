/**
 * Household invites and member reads against real Postgres: owners only, and
 * never across houses. Creates two ephemeral houses and removes them after.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashInviteToken } from "@/lib/access/invite-token";
import { all, get, initDb, lastInsertId, run } from "@/lib/db";
import { runWithRequestContext, type RequestContext } from "@/lib/db/request-context";
import { getHouseholdRepository } from "@/lib/repositories";
import { HouseholdInviteService } from "@/lib/services/household-invite.service";

const HAS_DB = Boolean(process.env.DATABASE_URL);

describe.runIf(HAS_DB)("household invites", () => {
  const stamp = Date.now();
  const service = new HouseholdInviteService();
  const householdIds: number[] = [];
  let ownerA: RequestContext;
  let memberA: RequestContext;
  let ownerB: RequestContext;

  async function addUser(
    householdId: number,
    name: string,
    role: "owner" | "member",
    status = "active"
  ): Promise<RequestContext> {
    await run(
      `INSERT INTO users (name, email, password_hash, household_id, household_role, account_status)
       VALUES (?, ?, 'x', ?, ?, ?)`,
      [name, `__invites_${stamp}_${householdId}_${name}@test.local`, householdId, role, status]
    );
    return { userId: String(await lastInsertId()), householdId, householdRole: role };
  }

  beforeAll(async () => {
    await initDb();
    for (const name of ["A", "B"]) {
      await run("INSERT INTO households (name, approval_status) VALUES (?, 'active')", [
        `__invites_${stamp}_${name}`,
      ]);
      householdIds.push(await lastInsertId());
    }
    const [a, b] = householdIds;
    ownerA = await addUser(a, "OwnerA", "owner");
    memberA = await addUser(a, "MemberA", "member");
    await addUser(a, "WaitingA", "member", "pending");
    ownerB = await addUser(b, "OwnerB", "owner");
  });

  afterAll(async () => {
    for (const id of householdIds) {
      await run("DELETE FROM household_invites WHERE household_id = ?", [id]);
      await run("DELETE FROM users WHERE household_id = ?", [id]);
      await run("DELETE FROM households WHERE id = ?", [id]);
    }
  });

  it("creates, lists and revokes, storing only the hash", async () => {
    await runWithRequestContext(ownerA, async () => {
      const { invite, path } = await service.create({ email: "New.Person@Example.com" });
      const token = new URL(path, "http://x").searchParams.get("invite")!;

      const row = await get<{ token_hash: string; email: string }>(
        "SELECT token_hash, email FROM household_invites WHERE id = ?",
        [invite.id]
      );
      expect(row).toEqual({ token_hash: hashInviteToken(token), email: "new.person@example.com" });

      expect(await service.listOpen()).toEqual([invite]);
      await service.revoke(invite.id);
      expect(await service.listOpen()).toEqual([]);
      await expect(service.revoke(invite.id)).rejects.toThrow(/already been used, revoked/);
    });
  });

  it("refuses a member who is not an owner", async () => {
    const { invite } = await runWithRequestContext(ownerA, () => service.create());
    await runWithRequestContext(memberA, async () => {
      await expect(service.create()).rejects.toThrow(/Only an owner/);
      await expect(service.listOpen()).rejects.toThrow(/Only an owner/);
      await expect(service.revoke(invite.id)).rejects.toThrow(/Only an owner/);
    });
    await runWithRequestContext(ownerA, () => service.revoke(invite.id));
  });

  it("keeps house A's invites out of house B's reach", async () => {
    const { invite } = await runWithRequestContext(ownerA, () => service.create());
    await runWithRequestContext(ownerB, async () => {
      expect(await service.listOpen()).toEqual([]);
      await expect(service.revoke(invite.id)).rejects.toThrow(/already been used, revoked/);
    });
    const open = await runWithRequestContext(ownerA, () => service.listOpen());
    expect(open.map((i) => i.id)).toEqual([invite.id]);
    const rows = await all<{ household_id: number }>(
      "SELECT household_id FROM household_invites WHERE id = ? AND revoked_at IS NULL",
      [invite.id]
    );
    expect(rows).toEqual([{ household_id: householdIds[0] }]);
  });

  it("lists members of the current house only, with role and status", async () => {
    const people = await runWithRequestContext(ownerA, () =>
      getHouseholdRepository().listMembers()
    );
    expect(people.map(({ name, role, accountStatus }) => [name, role, accountStatus])).toEqual([
      ["OwnerA", "owner", "active"],
      ["MemberA", "member", "active"],
      ["WaitingA", "member", "pending"],
    ]);
    await expect(
      runWithRequestContext({}, () => getHouseholdRepository().listMembers())
    ).rejects.toThrow(/household context/);
  });
});
