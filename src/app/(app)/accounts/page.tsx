import { auth } from "@/lib/auth";
import { getUserRepository } from "@/lib/repositories";
import { AccountsManage } from "@/components/accounts/accounts-manage";
import type { HouseholdMember } from "@/lib/types/household-member";

export default async function AccountsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const userId = Number(session.user.id);

  const others = await getUserRepository().findAllExcept(userId);
  const otherMembers: HouseholdMember[] = others.map((u) => ({ id: u.id, name: u.name }));

  return (
    <div className="p-4 space-y-6 pb-24 md:pb-6">
      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Accounts</h1>
      <AccountsManage otherMembers={otherMembers} currentUserId={userId} />
    </div>
  );
}
