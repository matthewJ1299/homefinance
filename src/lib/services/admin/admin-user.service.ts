import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { withTransaction } from "@/lib/db";
import type { AccessStatus, HouseholdRole } from "@/lib/access/account-access";
import {
  getAdminAuditRepository,
  getAdminHouseholdRepository,
  getAdminUserRepository,
  getSignInAttemptRepository,
  getTwoFactorRepository,
  getUserRepository,
} from "@/lib/repositories";
import type { LockedHousehold } from "@/lib/repositories/interfaces/admin-household.repository";
import type { AdminUserSummary } from "@/lib/repositories/interfaces/admin-user.repository";
import { AdminHouseholdService } from "@/lib/services/admin/admin-household.service";
import {
  AdminRuleError,
  assertOwnerRemains,
  assertStillAdmin,
  assertSuperAdminRemains,
  isPgError,
  requireTransition,
  type AccessTransition,
} from "@/lib/services/admin/admin-rules";
import { BCRYPT_ROUNDS, PasswordService } from "@/lib/services/password.service";

const FOREIGN_KEY_VIOLATION = "23503";
const UNIQUE_VIOLATION = "23505";

export interface CreatedUser {
  userId: number;
  /** Only when we generated one. Shown once; it is stored only as a hash. */
  tempPassword: string | null;
}

interface Locked {
  user: AdminUserSummary;
  people: AdminUserSummary[];
  houses: Map<number, LockedHousehold>;
}

export class AdminUserService {
  constructor(
    private users = getAdminUserRepository(),
    private households = getAdminHouseholdRepository(),
    private audit = getAdminAuditRepository(),
    private accounts = getUserRepository(),
    private passwords = new PasswordService(),
    private houseService = new AdminHouseholdService(),
    private twoFactor = getTwoFactorRepository(),
    private signIns = getSignInAttemptRepository()
  ) {}

  async createHouseWithOwner(
    actorUserId: number,
    input: {
      householdName: string;
      ownerName: string;
      ownerEmail: string;
      ownerPassword: string | null;
    }
  ): Promise<CreatedUser & { householdId: number }> {
    const account = await this.prepareAccount(input.ownerEmail, input.ownerPassword);
    return this.refuseDuplicateEmail(() =>
      withTransaction(async () => {
        const householdId = await this.houseService.create(actorUserId, input.householdName);
        const userId = await this.insertUser(actorUserId, {
          householdId,
          name: input.ownerName,
          email: input.ownerEmail,
          passwordHash: account.passwordHash,
          householdRole: "owner",
        });
        return { householdId, userId, tempPassword: account.tempPassword };
      })
    );
  }

  async createUserInHouse(
    actorUserId: number,
    input: {
      householdId: number;
      name: string;
      email: string;
      password: string | null;
      householdRole: HouseholdRole;
    }
  ): Promise<CreatedUser> {
    const account = await this.prepareAccount(input.email, input.password);
    return this.refuseDuplicateEmail(() =>
      withTransaction(async () => {
        const { people, houses } = await this.lockHouses(actorUserId, [input.householdId]);
        const house = houses.get(input.householdId)!;
        const householdRole = this.roleOnArrival(people, house.id, input.householdRole);
        assertOwnerRemains(
          people,
          [
            ...people,
            {
              id: 0,
              householdId: house.id,
              isSuperAdmin: false,
              accountStatus: "active",
              householdRole,
            },
          ],
          house.id,
          `${house.name} has no active owner. Add this person as an owner, or reinstate the current owner first.`
        );
        const userId = await this.insertUser(actorUserId, {
          householdId: house.id,
          name: input.name,
          email: input.email,
          passwordHash: account.passwordHash,
          householdRole,
        });
        return { userId, tempPassword: account.tempPassword };
      })
    );
  }

  async setStatus(
    actorUserId: number,
    userId: number,
    to: AccessStatus,
    /** Shown to whoever is shut out. Dropped when they are let in. */
    note?: string | null
  ): Promise<AccessTransition & { name: string }> {
    return this.change(actorUserId, userId, [], async ({ user, people }) => {
      const transition = requireTransition(user.name, user.accountStatus, to);
      if (userId === actorUserId) {
        throw new AdminRuleError(
          "You can't suspend yourself. Another super-admin has to do it."
        );
      }
      const after = withChange(people, userId, { accountStatus: to });
      if (user.isSuperAdmin) assertSuperAdminRemains(after);
      assertOwnerRemains(
        people,
        after,
        user.householdId,
        to === "active"
          ? `This house has no active owner. Make ${user.name} an owner, or reinstate the current owner first.`
          : `${user.name} is the only active owner of this house. Make someone else an owner first, or suspend the whole house.`
      );
      await this.users.setAccountStatus(userId, to, to === "active" ? null : note?.trim() || null);
      await this.audit.record({
        actorUserId,
        action: "user.status",
        householdId: user.householdId,
        targetUserId: userId,
        detail: transition.past,
      });
      return { ...transition, name: user.name };
    });
  }

  async setRole(actorUserId: number, userId: number, role: HouseholdRole): Promise<void> {
    await this.change(actorUserId, userId, [], async ({ user, people }) => {
      if (user.householdRole === role) return;
      if (userId === actorUserId && role === "member") {
        throw new AdminRuleError(
          "You can't remove your own ownership here. Another super-admin has to do it."
        );
      }
      assertOwnerRemains(
        people,
        withChange(people, userId, { householdRole: role }),
        user.householdId,
        `${user.name} is the only active owner of this house. Make someone else an owner first.`
      );
      await this.users.setHouseholdRole(userId, role);
      await this.audit.record({
        actorUserId,
        action: "user.role",
        householdId: user.householdId,
        targetUserId: userId,
        detail: role === "owner" ? "Made an owner" : "Made a member",
      });
    });
  }

  async setSuperAdmin(actorUserId: number, userId: number, isSuperAdmin: boolean): Promise<void> {
    await this.change(actorUserId, userId, [], async ({ user, people }) => {
      if (user.isSuperAdmin === isSuperAdmin) return;
      if (!isSuperAdmin) {
        assertSuperAdminRemains(withChange(people, userId, { isSuperAdmin }));
        if (userId === actorUserId) {
          throw new AdminRuleError(
            "You can't remove your own super-admin access. Another super-admin has to do it."
          );
        }
      } else if (user.accountStatus !== "active") {
        throw new AdminRuleError(
          `${user.name} is ${user.accountStatus}. Only an active person can be a super-admin.`
        );
      }
      await this.users.setUserSuperAdmin(userId, isSuperAdmin);
      await this.audit.record({
        actorUserId,
        action: "user.super_admin",
        householdId: user.householdId,
        targetUserId: userId,
        detail: isSuperAdmin ? "Made a super-admin" : "Super-admin access removed",
      });
    });
  }

  async move(actorUserId: number, userId: number, toHouseholdId: number): Promise<void> {
    let name = "This person";
    const hasData = () =>
      new AdminRuleError(
        `${name} already has transactions, budgets or other records in their current house, so they can't be moved. ` +
          "Those records belong to that house. Suspend this account and add them to the other house with a different email address instead."
      );
    try {
      await this.change(actorUserId, userId, [toHouseholdId], async ({ user, people, houses }) => {
        name = user.name;
        const from = houses.get(user.householdId)!;
        const to = houses.get(toHouseholdId)!;
        if (from.id === to.id) throw new AdminRuleError(`${name} is already in ${to.name}.`);

        const householdRole = this.roleOnArrival(people, to.id, "member");
        const after = withChange(people, userId, { householdId: to.id, householdRole });
        assertOwnerRemains(
          people,
          after,
          from.id,
          `${name} is the only active owner of ${from.name}. Make someone else an owner first.`
        );
        assertOwnerRemains(
          people,
          after,
          to.id,
          `${to.name} has no active owner. Reinstate its owner before moving anyone in.`
        );
        if (await this.users.hasLooseRecords(userId)) throw hasData();

        await this.users.moveUserToHousehold(userId, to.id);
        if (householdRole !== user.householdRole) {
          await this.users.setHouseholdRole(userId, householdRole);
        }
        // Recorded against both, so each house's history shows it.
        for (const householdId of [from.id, to.id]) {
          await this.audit.record({
            actorUserId,
            action: "user.move",
            householdId,
            targetUserId: userId,
            detail: `Moved from ${from.name} to ${to.name}`,
          });
        }
      });
    } catch (err) {
      if (isPgError(err, FOREIGN_KEY_VIOLATION)) throw hasData();
      throw err;
    }
  }

  /** The temporary password, once. It must only ever reach the admin's screen. */
  async resetPassword(actorUserId: number, userId: number): Promise<string> {
    return this.change(actorUserId, userId, [], async ({ user }) => {
      const tempPassword = await this.passwords.adminResetPassword(userId);
      await this.audit.record({
        actorUserId,
        action: "user.password_reset",
        householdId: user.householdId,
        targetUserId: userId,
        detail: "Password reset",
      });
      return tempPassword;
    });
  }

  /** For someone who has lost their phone and their recovery codes. */
  async resetTwoFactor(actorUserId: number, userId: number): Promise<void> {
    await this.change(actorUserId, userId, [], async ({ user }) => {
      if (userId === actorUserId) {
        throw new AdminRuleError("Change your own two-step sign-in in Settings, where it asks for a code.");
      }
      if (!(await this.twoFactor.remove(userId))) {
        throw new AdminRuleError(`${user.name} doesn't have two-step sign-in on.`);
      }
      await this.signIns.clearFailures(user.email);
      await this.audit.record({
        actorUserId,
        action: "user.two_factor_reset",
        householdId: user.householdId,
        targetUserId: userId,
        detail: "Two-step sign-in reset",
      });
    });
  }

  /**
   * Checks and writes on one snapshot nobody else can move. Two admins demoting
   * each other at once queue here, and the second sees the first one's result.
   */
  private async change<T>(
    actorUserId: number,
    userId: number,
    otherHouseholdIds: number[],
    fn: (locked: Locked) => Promise<T>
  ): Promise<T> {
    return withTransaction(async () => {
      const found = await this.users.getUser(userId);
      if (!found) throw new AdminRuleError("That person no longer exists.");
      const { people, houses } = await this.lockHouses(actorUserId, [
        found.householdId,
        ...otherHouseholdIds,
      ]);
      const user = people.find((p) => p.id === userId);
      if (!user || user.householdId !== found.householdId) {
        throw new AdminRuleError("Someone else just changed this person. Reload and try again.");
      }
      return fn({ user, people, houses });
    });
  }

  private async lockHouses(actorUserId: number, householdIds: number[]) {
    const ids = [...new Set(householdIds)].sort((a, b) => a - b);
    const houses = new Map<number, LockedHousehold>();
    for (const id of ids) {
      const house = await this.households.lockHousehold(id);
      if (!house) throw new AdminRuleError("That house no longer exists.");
      houses.set(id, house);
    }
    const people = await this.users.lockPeople(ids);
    assertStillAdmin(people, actorUserId);
    return { houses, people };
  }

  /** The first person into an empty house owns it, or nobody could run it. */
  private roleOnArrival(
    people: readonly AdminUserSummary[],
    householdId: number,
    wanted: HouseholdRole
  ): HouseholdRole {
    return people.some((p) => p.householdId === householdId) ? wanted : "owner";
  }

  private async prepareAccount(email: string, chosenPassword: string | null) {
    if (await this.accounts.emailExists(email)) throw duplicateEmail();
    const tempPassword = chosenPassword ? null : randomBytes(12).toString("base64url");
    // Hashed before the transaction: it is slow, and nothing should wait on it.
    const passwordHash = await bcrypt.hash(chosenPassword ?? tempPassword!, BCRYPT_ROUNDS);
    return { passwordHash, tempPassword };
  }

  private async insertUser(
    actorUserId: number,
    input: {
      householdId: number;
      name: string;
      email: string;
      passwordHash: string;
      householdRole: HouseholdRole;
    }
  ): Promise<number> {
    const userId = await this.users.createUser({ ...input, mustChangePassword: true });
    await this.audit.record({
      actorUserId,
      action: "user.create",
      householdId: input.householdId,
      targetUserId: userId,
      detail: input.householdRole === "owner" ? "Added as an owner" : "Added as a member",
    });
    return userId;
  }

  private async refuseDuplicateEmail<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isPgError(err, UNIQUE_VIOLATION)) throw duplicateEmail();
      throw err;
    }
  }
}

function duplicateEmail(): AdminRuleError {
  return new AdminRuleError("Someone already has an account with that email address.");
}

function withChange(
  people: readonly AdminUserSummary[],
  userId: number,
  change: Partial<AdminUserSummary>
): AdminUserSummary[] {
  return people.map((p) => (p.id === userId ? { ...p, ...change } : p));
}
