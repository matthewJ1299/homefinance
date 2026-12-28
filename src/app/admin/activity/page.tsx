import { ActivityList } from "@/components/admin/activity-list";
import { PageHeader } from "@/components/ui/page-header";
import { getAdminAuditRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

const SHOWN = 100;

export default async function AdminActivityPage() {
  const entries = await getAdminAuditRepository().listRecent({ limit: SHOWN });
  return (
    <div className="space-y-4">
      <PageHeader
        title="Activity"
        description={`The last ${SHOWN} changes made by super-admins, newest first.`}
      />
      <div className="rounded-lg border bg-card">
        <ActivityList entries={entries} showHouse />
      </div>
    </div>
  );
}
