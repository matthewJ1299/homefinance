import { isHouseholdOwner } from "@/lib/access/household-owner";
import {
  generateInviteToken,
  hashInviteToken,
  invitePath,
  INVITE_TTL_DAYS,
} from "@/lib/access/invite-token";
import { getRequestContext } from "@/lib/db/request-context";
import { getHouseholdInviteRepository } from "@/lib/repositories";
import type { IHouseholdInviteRepository } from "@/lib/repositories/interfaces/household-invite.repository";
import type { OpenHouseholdInvite } from "@/lib/types/household-invite";
import { createHouseholdInviteSchema } from "@/lib/validators/household-invite.schema";

export const MAX_OPEN_INVITES = 10;

/** A rule the person ran into, worded for them. Not a crash. */
export class HouseholdInviteRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HouseholdInviteRuleError";
  }
}

export interface CreatedHouseholdInvite {
  invite: OpenHouseholdInvite;
  /** Holds the raw token. This is the only time it exists outside the link. */
  path: string;
}

export class HouseholdInviteService {
  constructor(private invites: IHouseholdInviteRepository = getHouseholdInviteRepository()) {}

  async create(input: { email?: string | null } = {}): Promise<CreatedHouseholdInvite> {
    this.requireOwner();
    const parsed = createHouseholdInviteSchema.safeParse(input);
    if (!parsed.success) {
      throw new HouseholdInviteRuleError(parsed.error.issues[0].message);
    }
    const { email } = parsed.data;

    const createdByUserId = Number(getRequestContext()?.userId);
    if (!Number.isInteger(createdByUserId) || createdByUserId <= 0) {
      throw new Error("Missing user context");
    }

    const open = await this.listOpen();
    if (open.length >= MAX_OPEN_INVITES) {
      throw new HouseholdInviteRuleError(
        `You already have ${MAX_OPEN_INVITES} open invites. Revoke one to make room.`
      );
    }

    const token = generateInviteToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
    const id = await this.invites.create({
      tokenHash: hashInviteToken(token),
      email,
      createdByUserId,
      expiresAt,
    });
    return {
      invite: { id, email, expiresAt: expiresAt.toISOString() },
      path: invitePath(token),
    };
  }

  /** Invites that can still be used, newest first. */
  async listOpen(): Promise<OpenHouseholdInvite[]> {
    this.requireOwner();
    const now = Date.now();
    const invites = await this.invites.listForCurrentHousehold();
    return invites
      .filter((i) => !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt).getTime() > now)
      .map((i) => ({
        id: i.id,
        email: i.email,
        // pg hands back a Date for a timestamptz, whatever the row type says.
        expiresAt: new Date(i.expiresAt).toISOString(),
      }));
  }

  async revoke(inviteId: number): Promise<void> {
    this.requireOwner();
    if (!(await this.invites.revoke(inviteId))) {
      throw new HouseholdInviteRuleError("That invite has already been used, revoked or expired.");
    }
  }

  private requireOwner(): void {
    if (!isHouseholdOwner()) {
      throw new HouseholdInviteRuleError("Only an owner of the house can manage invites.");
    }
  }
}
