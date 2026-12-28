import { beforeEach, describe, expect, it } from "vitest";
import { hashInviteToken } from "@/lib/access/invite-token";
import { runWithRequestContext, type RequestContext } from "@/lib/db/request-context";
import type {
  HouseholdInvite,
  IHouseholdInviteRepository,
} from "@/lib/repositories/interfaces/household-invite.repository";
import {
  HouseholdInviteRuleError,
  HouseholdInviteService,
  MAX_OPEN_INVITES,
} from "./household-invite.service";

const DAY_MS = 24 * 60 * 60 * 1000;

class FakeInvites implements IHouseholdInviteRepository {
  rows: HouseholdInvite[] = [];
  created: Parameters<IHouseholdInviteRepository["create"]>[0][] = [];

  add(overrides: Partial<HouseholdInvite> = {}): HouseholdInvite {
    const row: HouseholdInvite = {
      id: this.rows.length + 1,
      householdId: 1,
      email: null,
      createdByName: "Owner",
      acceptedByName: null,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + DAY_MS).toISOString(),
      acceptedAt: null,
      revokedAt: null,
      ...overrides,
    };
    this.rows.unshift(row);
    return row;
  }
  async create(input: Parameters<IHouseholdInviteRepository["create"]>[0]) {
    this.created.push(input);
    return this.add({ email: input.email, expiresAt: input.expiresAt.toISOString() }).id;
  }
  async listForCurrentHousehold() {
    return this.rows;
  }
  async revoke(id: number) {
    const row = this.rows.find((r) => r.id === id && !r.revokedAt && !r.acceptedAt);
    if (row) row.revokedAt = new Date().toISOString();
    return row != null;
  }
  async findOpenByTokenHash() {
    return null;
  }
  async markAccepted() {
    return false;
  }
}

const OWNER: RequestContext = { userId: "7", householdId: 1, householdRole: "owner" };

describe("HouseholdInviteService", () => {
  let repo: FakeInvites;
  let service: HouseholdInviteService;
  const asOwner = <T>(fn: () => Promise<T>) => runWithRequestContext(OWNER, fn);

  beforeEach(() => {
    repo = new FakeInvites();
    service = new HouseholdInviteService(repo);
  });

  it("stores only the hash of the token it returns", async () => {
    const { path } = await asOwner(() => service.create());
    const token = new URL(path, "http://x").searchParams.get("invite")!;
    expect(token.length).toBeGreaterThan(20);
    expect(repo.created[0].tokenHash).toBe(hashInviteToken(token));
    expect(JSON.stringify(repo.created)).not.toContain(token);
  });

  it("records who made it and expires it in seven days", async () => {
    await asOwner(() => service.create());
    expect(repo.created[0].createdByUserId).toBe(7);
    const days = (repo.created[0].expiresAt.getTime() - Date.now()) / DAY_MS;
    expect(days).toBeCloseTo(7, 2);
  });

  it.each([
    ["  Sydney@Example.COM ", "sydney@example.com"],
    ["", null],
    ["   ", null],
    [null, null],
    [undefined, null],
  ])("normalises the email %j to %j", async (email, expected) => {
    const { invite } = await asOwner(() => service.create({ email }));
    expect(invite.email).toBe(expected);
    expect(repo.created[0].email).toBe(expected);
  });

  it("refuses something that is not an email", async () => {
    await expect(asOwner(() => service.create({ email: "sydney" }))).rejects.toThrow(
      HouseholdInviteRuleError
    );
    expect(repo.created).toHaveLength(0);
  });

  it("lists only invites that can still be used", async () => {
    const open = repo.add({ email: "a@b.co" });
    repo.add({ acceptedAt: new Date().toISOString() });
    repo.add({ revokedAt: new Date().toISOString() });
    repo.add({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    expect((await asOwner(() => service.listOpen())).map((i) => i.id)).toEqual([open.id]);
  });

  it("caps open invites, and revoking one makes room", async () => {
    repo.add({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    for (let i = 0; i < MAX_OPEN_INVITES; i++) await asOwner(() => service.create());
    await expect(asOwner(() => service.create())).rejects.toThrow(/10 open invites/);
    await asOwner(() => service.revoke(repo.rows[0].id));
    await expect(asOwner(() => service.create())).resolves.toBeDefined();
  });

  it("says so when there is nothing left to revoke", async () => {
    await expect(asOwner(() => service.revoke(999))).rejects.toThrow(HouseholdInviteRuleError);
  });

  it.each<[string, RequestContext]>([
    ["a member", { ...OWNER, householdRole: "member" }],
    ["a super-admin who is only a member", { ...OWNER, householdRole: "member", isSuperAdmin: true }],
    ["a context with no role", { userId: "7", householdId: 1 }],
  ])("refuses %s everything", async (_label, ctx) => {
    const { id } = repo.add();
    for (const attempt of [
      () => service.create(),
      () => service.listOpen(),
      () => service.revoke(id),
    ]) {
      await expect(runWithRequestContext<Promise<unknown>>(ctx, attempt)).rejects.toThrow(HouseholdInviteRuleError);
    }
    expect(repo.created).toHaveLength(0);
    expect(repo.rows[0].revokedAt).toBeNull();
  });
});
