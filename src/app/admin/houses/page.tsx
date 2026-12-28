import Link from "next/link";
import { CreateHouseForm } from "@/components/admin/house-forms";
import { Panel } from "@/components/admin/panel";
import { Pill, StatusBadge } from "@/components/admin/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FEATURES } from "@/lib/features/registry";
import { getAdminHouseholdRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function AdminHousesPage() {
  const households = await getAdminHouseholdRepository().listHouseholds();

  return (
    <div className="space-y-6">
      <PageHeader title="Houses" description="Open a house to change its access, features or people." />

      <Panel
        title="Create house"
        description="Starts active and empty. To create its owner in the same step, use Users."
      >
        <CreateHouseForm />
      </Panel>

      <Panel flush title={`${households.length} in total`}>
        {households.length === 0 ? (
          <EmptyState message="No houses yet." />
        ) : (
          <ul className="divide-y">
            {households.map((h) => (
              <li key={h.id} className="space-y-2 p-4 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/houses/${h.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {h.name}
                  </Link>
                  <StatusBadge status={h.approvalStatus} />
                </p>
                <p className="text-muted-foreground">
                  {h.memberCount} {h.memberCount === 1 ? "person" : "people"} · AI tier {h.aiTier}
                </p>
                <div className="flex flex-wrap gap-1">
                  {h.enabledFeatureKeys.length === 0 ? (
                    <span className="text-muted-foreground">No features on</span>
                  ) : (
                    h.enabledFeatureKeys.map((key) => <Pill key={key}>{FEATURES[key].label}</Pill>)
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
