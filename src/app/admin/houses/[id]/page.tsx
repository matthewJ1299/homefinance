import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessActions } from "@/components/admin/access-actions";
import { ActivityList } from "@/components/admin/activity-list";
import { EntitlementsForm, RenameHouseForm } from "@/components/admin/house-forms";
import { AddPersonSheet } from "@/components/admin/new-user-sheets";
import { Panel } from "@/components/admin/panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { UserRow } from "@/components/admin/user-row";
import { EmptyState } from "@/components/ui/empty-state";
import type { AccessStatus } from "@/lib/access/account-access";
import { auth } from "@/lib/auth";
import {
  getAdminAuditRepository,
  getAdminHouseholdRepository,
  getAdminUserRepository,
} from "@/lib/repositories";
import { formatDisplayDateTime } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

const STATUS_TEXT: Record<AccessStatus, string> = {
  pending: "This house is waiting for approval. Nobody in it can use the app yet.",
  active: "Everyone active in this house can use the app.",
  rejected: "This house was turned down. Nobody in it can use the app.",
  suspended: "Everyone in this house is locked out. Their records are all still here.",
};

export default async function AdminHouseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const householdId = Number((await params).id);
  if (!Number.isInteger(householdId) || householdId < 1 || householdId > 2_147_483_647) notFound();

  const householdRepo = getAdminHouseholdRepository();
  const [session, household, households, members, activity, hasFeatureRows] = await Promise.all([
    auth(),
    householdRepo.getHousehold(householdId),
    householdRepo.listHouseholds(),
    getAdminUserRepository().listUsers({ householdId }),
    getAdminAuditRepository().listRecent({ householdId, limit: 10 }),
    householdRepo.hasFeatureRows(householdId),
  ]);
  if (!household) notFound();

  const houses = households.map(({ id, name }) => ({ id, name }));
  const awaitingFirstApproval =
    !hasFeatureRows &&
    (household.approvalStatus === "pending" || household.approvalStatus === "rejected");

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/houses" className="text-sm text-muted-foreground hover:underline">
          Back to houses
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{household.name}</h1>
          <StatusBadge status={household.approvalStatus} />
        </div>
        <p className="text-sm text-muted-foreground">
          {household.memberCount} {household.memberCount === 1 ? "person" : "people"} · Registered{" "}
          {formatDisplayDateTime(household.createdAt)}
        </p>
      </div>

      <Panel title="Access" description={STATUS_TEXT[household.approvalStatus]}>
        <AccessActions
          target={{ kind: "house", id: householdId, name: household.name }}
          status={household.approvalStatus}
        />
      </Panel>

      <Panel
        flush
        title="People"
        actions={<AddPersonSheet houses={[{ id: householdId, name: household.name }]} />}
      >
        {members.length === 0 ? (
          <EmptyState message="Nobody in this house yet. The first person you add owns it." />
        ) : (
          <ul className="divide-y">
            {members.map((m) => (
              <UserRow
                key={m.id}
                user={m}
                houses={houses}
                isSelf={String(m.id) === session?.user?.id}
              />
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Rename">
        <RenameHouseForm householdId={householdId} name={household.name} />
      </Panel>

      <Panel
        title="Feature entitlements"
        description={
          awaitingFirstApproval
            ? "Mortgage and Goals are switched on when you approve, unless you save a choice here first."
            : "What this house can use."
        }
      >
        <EntitlementsForm
          householdId={householdId}
          enabledKeys={household.enabledFeatureKeys}
          aiTier={household.aiTier}
        />
      </Panel>

      <Panel flush title="Recent activity">
        <ActivityList entries={activity} />
      </Panel>
    </div>
  );
}
