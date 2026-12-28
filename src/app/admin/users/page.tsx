import Link from "next/link";
import { AddPersonSheet, NewHouseSheet } from "@/components/admin/new-user-sheets";
import { Panel } from "@/components/admin/panel";
import { UserRow } from "@/components/admin/user-row";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { SelectField } from "@/components/ui/select-field";
import { ACCESS_STATUSES, isAccessStatus } from "@/lib/access/account-access";
import { auth } from "@/lib/auth";
import { getAdminHouseholdRepository, getAdminUserRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

/** A Postgres INTEGER. Anything past it in the URL would be a database error. */
const MAX_ID = 2_147_483_647;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; householdId?: string; status?: string }>;
}) {
  const params = await searchParams;
  const search = String(params.search ?? "").trim();
  const parsedHouse = Number(params.householdId);
  const householdId =
    Number.isInteger(parsedHouse) && parsedHouse > 0 && parsedHouse <= MAX_ID
      ? parsedHouse
      : undefined;
  const status = isAccessStatus(params.status) ? params.status : undefined;
  const isFiltered = Boolean(search || householdId || status);

  const [session, households, users] = await Promise.all([
    auth(),
    getAdminHouseholdRepository().listHouseholds(),
    getAdminUserRepository().listUsers({ search, householdId, status }),
  ]);
  const houses = households.map(({ id, name }) => ({ id, name }));
  const houseById = new Map(
    households.map((h) => [h.id, { name: h.name, status: h.approvalStatus }])
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Everyone in every house. Features are set per house, on its own page."
        actions={
          <div className="flex flex-wrap gap-2">
            <NewHouseSheet />
            {houses.length > 0 ? <AddPersonSheet houses={houses} /> : null}
          </div>
        }
      />

      <form method="get" role="search" className="grid items-end gap-3 sm:grid-cols-4">
        <div>
          <Label htmlFor="user-search">Search</Label>
          <Input
            id="user-search"
            name="search"
            defaultValue={search}
            placeholder="Name or email"
            className="mt-1 h-9"
          />
        </div>
        <SelectField
          id="user-house"
          label="House"
          name="householdId"
          defaultValue={householdId ?? ""}
        >
          <option value="">All houses</option>
          {houses.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </SelectField>
        <SelectField id="user-status" label="Status" name="status" defaultValue={status ?? ""}>
          <option value="">Any status</option>
          {ACCESS_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s[0].toUpperCase() + s.slice(1)}
            </option>
          ))}
        </SelectField>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
          {isFiltered ? (
            <Link href="/admin/users" className="text-sm text-primary hover:underline">
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      <Panel flush title={`${users.length} ${users.length === 1 ? "person" : "people"}`}>
        {users.length === 0 ? (
          <EmptyState message={isFiltered ? "Nobody matches those filters." : "Nobody here yet."} />
        ) : (
          <ul className="divide-y">
            {users.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                houses={houses}
                house={houseById.get(u.householdId)}
                isSelf={String(u.id) === session?.user?.id}
              />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
