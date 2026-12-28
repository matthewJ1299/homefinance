import Link from "next/link";
import { ApprovalRow } from "@/components/admin/approval-row";
import { Panel } from "@/components/admin/panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getAdminReportingRepository } from "@/lib/repositories";
import type {
  ApprovalHouse,
  ApprovalPerson,
} from "@/lib/repositories/interfaces/admin-reporting.repository";
import { formatDisplayDateTime } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

function When({ item }: { item: ApprovalHouse | ApprovalPerson }) {
  return (
    <p className="text-xs text-muted-foreground">
      Registered {formatDisplayDateTime(item.registeredAt)}
      {item.rejectedAt ? ` · Rejected ${formatDisplayDateTime(item.rejectedAt)}` : null}
      {item.note ? ` · “${item.note}”` : null}
    </p>
  );
}

function HouseLink({ id, name }: { id: number; name: string }) {
  return (
    <Link href={`/admin/houses/${id}`} className="text-primary hover:underline">
      {name}
    </Link>
  );
}

function HouseRow({ house, status }: { house: ApprovalHouse; status: "pending" | "rejected" }) {
  return (
    <ApprovalRow target={{ kind: "house", id: house.id, name: house.name }} status={status}>
      <p className="font-medium">
        <HouseLink id={house.id} name={house.name} />
      </p>
      <p className="break-words">
        {house.ownerName ? `${house.ownerName} · ${house.ownerEmail}` : "Nobody in this house yet"}
      </p>
      <When item={house} />
    </ApprovalRow>
  );
}

function PersonRow({ person, status }: { person: ApprovalPerson; status: "pending" | "rejected" }) {
  return (
    <ApprovalRow target={{ kind: "person", id: person.id, name: person.name }} status={status}>
      <p className="font-medium">{person.name}</p>
      <p className="break-words">{person.email}</p>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>
          {status === "pending" ? "Joining " : "Wanted to join "}
          <HouseLink id={person.householdId} name={person.householdName} />
          {person.invitedByName ? `, invited by ${person.invitedByName}` : null}
        </span>
        {/* Approving someone into a house that is itself shut won't let them in. */}
        {person.householdStatus !== "active" ? (
          <StatusBadge status={person.householdStatus} />
        ) : null}
      </p>
      <When item={person} />
    </ApprovalRow>
  );
}

export default async function AdminApprovalsPage() {
  const repo = getAdminReportingRepository();
  const [houses, people, rejectedHouses, rejectedPeople] = await Promise.all([
    repo.listHousesForApproval("pending"),
    repo.listPeopleForApproval("pending"),
    repo.listHousesForApproval("rejected"),
    repo.listPeopleForApproval("rejected"),
  ]);
  const waiting = houses.length + people.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals"
        description="New houses, and people joining a house that's already here. Nobody gets in until you approve them."
      />

      {waiting === 0 ? (
        <div className="rounded-lg border border-dashed p-4">
          <EmptyState
            title="You're all caught up"
            message="When someone registers, they'll wait here for you."
          />
        </div>
      ) : null}

      {houses.length > 0 ? (
        <Panel
          flush
          title={`New houses (${houses.length})`}
          description="Approving a house lets its owner in."
        >
          <ul className="divide-y">
            {houses.map((h) => (
              <HouseRow key={h.id} house={h} status="pending" />
            ))}
          </ul>
        </Panel>
      ) : null}

      {people.length > 0 ? (
        <Panel
          flush
          title={`People joining a house (${people.length})`}
          description="Once approved, they can see everything in that house."
        >
          <ul className="divide-y">
            {people.map((p) => (
              <PersonRow key={p.id} person={p} status="pending" />
            ))}
          </ul>
        </Panel>
      ) : null}

      {rejectedHouses.length + rejectedPeople.length > 0 ? (
        <Panel
          flush
          title="Recently rejected"
          description="Changed your mind? Approving lets them in as normal."
        >
          <ul className="divide-y">
            {rejectedHouses.map((h) => (
              <HouseRow key={`house-${h.id}`} house={h} status="rejected" />
            ))}
            {rejectedPeople.map((p) => (
              <PersonRow key={`person-${p.id}`} person={p} status="rejected" />
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
