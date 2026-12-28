import bcrypt from "bcryptjs";
import { BCRYPT_ROUNDS } from "@/lib/services/password.service";
import { withTransaction } from "@/lib/db";
import { runWithRequestContext } from "@/lib/db/request-context";
import { bootstrapHouseholdDefaults } from "@/lib/db/bootstrap-household-defaults";
import { hashInviteToken } from "@/lib/access/invite-token";
import {
  NotificationService,
  isNotificationConfigured,
  type NotificationPayload,
} from "@/lib/services/notification.service";
import {
  getAdminHouseholdRepository,
  getAdminUserRepository,
  getHouseholdInviteRepository,
  getUserRepository,
} from "@/lib/repositories";
import type { OpenInvite } from "@/lib/repositories/interfaces/household-invite.repository";

export const MAX_PENDING_HOUSEHOLDS = 100;

export const REGISTRATION_ERRORS = {
  duplicateEmail: "An account with this email already exists. Try signing in instead.",
  inviteUnusable: "This invite can't be used any more. Ask for a new one.",
  inviteOtherEmail: "This invite is for a different email address.",
  tooManyPending: "We can't take new houses right now. Please try again in a few days.",
} as const;

export interface Registration {
  personName: string;
  householdName: string;
  kind: "new_house" | "join";
}

export type RegistrationResult =
  | { success: true; registration: Registration }
  | { success: false; error: string };

interface Person {
  name: string;
  email: string;
  password: string;
}

class InviteSpentError extends Error {}

function isDuplicateEmail(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const { code, constraint } = err as { code?: unknown; constraint?: unknown };
  return code === "23505" && constraint === "users_email_unique";
}

export function approvalNotification(registration: Registration): NotificationPayload {
  const { personName, householdName, kind } = registration;
  return {
    title: kind === "join" ? "Someone wants to join a house" : "A new house needs approval",
    body:
      kind === "join"
        ? `${personName} is waiting to join ${householdName}.`
        : `${personName} registered ${householdName}.`,
    url: "/admin",
    kind: "admin",
  };
}

export class RegistrationService {
  constructor(
    private users = getUserRepository(),
    private adminUsers = getAdminUserRepository(),
    private households = getAdminHouseholdRepository(),
    private invites = getHouseholdInviteRepository(),
    private pushSender: () => Pick<NotificationService, "sendToUser"> | null = () =>
      isNotificationConfigured() ? new NotificationService() : null
  ) {}

  findOpenInvite(token: string): Promise<OpenInvite | null> {
    return this.invites.findOpenByTokenHash(hashInviteToken(token));
  }

  /** One approval lets both in: the house waits, its owner is already active. */
  async registerPendingHousehold(
    input: Person & { householdName: string }
  ): Promise<RegistrationResult> {
    if (await this.users.emailExists(input.email)) {
      return { success: false, error: REGISTRATION_ERRORS.duplicateEmail };
    }
    const pending = (await this.households.listHouseholds()).filter(
      (h) => h.approvalStatus === "pending"
    );
    if (pending.length >= MAX_PENDING_HOUSEHOLDS) {
      return { success: false, error: REGISTRATION_ERRORS.tooManyPending };
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    return this.commit(
      { personName: input.name, householdName: input.householdName, kind: "new_house" },
      async () => {
        const householdId = await this.households.createHousehold(input.householdName, "pending");
        await bootstrapHouseholdDefaults(householdId);
        await this.adminUsers.createUser({
          householdId,
          name: input.name,
          email: input.email,
          passwordHash,
          accountStatus: "active",
          householdRole: "owner",
        });
      }
    );
  }

  /** The house is already approved; the person joining it is not. */
  async joinByInvite(input: Person & { token: string }): Promise<RegistrationResult> {
    const invite = await this.findOpenInvite(input.token);
    if (!invite) return { success: false, error: REGISTRATION_ERRORS.inviteUnusable };
    if (invite.email && invite.email.trim().toLowerCase() !== input.email.trim().toLowerCase()) {
      return { success: false, error: REGISTRATION_ERRORS.inviteOtherEmail };
    }
    if (await this.users.emailExists(input.email)) {
      return { success: false, error: REGISTRATION_ERRORS.duplicateEmail };
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    return this.commit(
      { personName: input.name, householdName: invite.householdName, kind: "join" },
      async () => {
        const userId = await this.adminUsers.createUser({
          householdId: invite.householdId,
          name: input.name,
          email: input.email,
          passwordHash,
          accountStatus: "pending",
          householdRole: "member",
        });
        if (!(await this.invites.markAccepted(invite.id, userId))) throw new InviteSpentError();
      }
    );
  }

  /**
   * Tells every active super-admin. Never throws: the account already exists by
   * now, and an admin who misses the push still sees it in /admin.
   */
  async notifySuperAdmins(registration: Registration): Promise<void> {
    try {
      const sender = this.pushSender();
      if (!sender) return;
      const payload = approvalNotification(registration);
      const admins = await this.users.findActiveSuperAdmins();
      await Promise.allSettled(
        admins.map(({ id, householdId }) =>
          runWithRequestContext({ householdId }, () => sender.sendToUser(id, payload))
        )
      );
    } catch (err) {
      console.error("[register] could not notify super-admins:", err);
    }
  }

  private async commit(
    registration: Registration,
    write: () => Promise<void>
  ): Promise<RegistrationResult> {
    try {
      await withTransaction(write);
      return { success: true, registration };
    } catch (err) {
      if (err instanceof InviteSpentError) {
        return { success: false, error: REGISTRATION_ERRORS.inviteUnusable };
      }
      if (isDuplicateEmail(err)) {
        return { success: false, error: REGISTRATION_ERRORS.duplicateEmail };
      }
      throw err;
    }
  }
}
