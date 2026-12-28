import { withTransaction } from "@/lib/db";
import { bootstrapHouseholdDefaults } from "@/lib/db/bootstrap-household-defaults";
import type { AccessStatus } from "@/lib/access/account-access";
import { FEATURES, FEATURE_KEYS, type FeatureKey } from "@/lib/features/registry";
import {
  getAdminAuditRepository,
  getAdminHouseholdRepository,
  getHouseholdFeatureRepository,
} from "@/lib/repositories";
import type { LockedHousehold } from "@/lib/repositories/interfaces/admin-household.repository";
import {
  AdminRuleError,
  requireTransition,
  type AccessTransition,
} from "@/lib/services/admin/admin-rules";

const listLabels = (keys: readonly FeatureKey[]) => keys.map((k) => FEATURES[k].label).join(", ");

export class AdminHouseholdService {
  constructor(
    private households = getAdminHouseholdRepository(),
    private features = getHouseholdFeatureRepository(),
    private audit = getAdminAuditRepository(),
    private bootstrap: (householdId: number) => Promise<void> = bootstrapHouseholdDefaults
  ) {}

  /** An active house with the starting categories and core features, and nobody in it yet. */
  async create(actorUserId: number, name: string): Promise<number> {
    return withTransaction(async () => {
      const householdId = await this.households.createHousehold(name, "active");
      await this.bootstrap(householdId);
      await this.households.grantCoreFeatures(householdId, actorUserId);
      await this.audit.record({
        actorUserId,
        action: "household.create",
        householdId,
        detail: "House created",
      });
      return householdId;
    });
  }

  async rename(actorUserId: number, householdId: number, name: string): Promise<void> {
    await withTransaction(async () => {
      const house = await this.lock(householdId);
      if (house.name === name) return;
      await this.households.renameHousehold(householdId, name);
      await this.audit.record({
        actorUserId,
        action: "household.rename",
        householdId,
        detail: `Renamed from ${house.name} to ${name}`,
      });
    });
  }

  async setStatus(
    actorUserId: number,
    householdId: number,
    to: AccessStatus,
    /** Shown to whoever is shut out. Dropped when they are let in. */
    note?: string | null
  ): Promise<AccessTransition & { name: string }> {
    return withTransaction(async () => {
      const house = await this.lock(householdId);
      const transition = requireTransition(house.name, house.approvalStatus, to);
      await this.households.setApprovalStatus(householdId, to, to === "active" ? null : note?.trim() || null);
      // First approval only. A reinstated house keeps what the admin had chosen,
      // and so does a pending one whose features were set before approving it.
      const firstApproval = to === "active" && house.approvalStatus !== "suspended";
      if (firstApproval && !(await this.households.hasFeatureRows(householdId))) {
        await this.households.grantCoreFeatures(householdId, actorUserId);
      }
      await this.audit.record({
        actorUserId,
        action: "household.status",
        householdId,
        detail: `House ${transition.past.toLowerCase()}`,
      });
      return { ...transition, name: house.name };
    });
  }

  async setEntitlements(
    actorUserId: number,
    input: {
      householdId: number;
      enabledFeatures: readonly FeatureKey[];
      aiTier: "free" | "paid";
    }
  ): Promise<void> {
    const { householdId, aiTier } = input;
    await withTransaction(async () => {
      await this.lock(householdId);
      const before = new Set(await this.features.listEnabledKeys(householdId));
      const beforeTier = await this.households.getAiTier(householdId);
      const wanted = new Set(input.enabledFeatures);
      for (const featureKey of FEATURE_KEYS) {
        await this.features.setEnabled({
          householdId,
          featureKey,
          enabled: wanted.has(featureKey),
          grantedByUserId: actorUserId,
        });
      }
      await this.households.setAiTier(householdId, aiTier);

      const on = FEATURE_KEYS.filter((k) => wanted.has(k) && !before.has(k));
      const off = FEATURE_KEYS.filter((k) => !wanted.has(k) && before.has(k));
      const changes = [
        on.length ? `Turned on ${listLabels(on)}` : null,
        off.length ? `Turned off ${listLabels(off)}` : null,
        aiTier !== beforeTier ? `AI tier set to ${aiTier}` : null,
      ].filter((c) => c !== null);
      if (changes.length === 0) return;
      await this.audit.record({
        actorUserId,
        action: "household.features",
        householdId,
        detail: changes.join(". "),
      });
    });
  }

  private async lock(householdId: number): Promise<LockedHousehold> {
    const house = await this.households.lockHousehold(householdId);
    if (!house) throw new AdminRuleError("That house no longer exists.");
    return house;
  }
}
