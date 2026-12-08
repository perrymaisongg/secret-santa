import { GroupTabs } from "@/components/group-tabs";
import { formatBudget, formatDate, requireMembership, statusLabels } from "@/lib/groups";
import { requireUser } from "@/lib/session";

export default async function GroupLayout({ children, params }: LayoutProps<"/g/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group } = await requireMembership(id, user.id);

  const budget = formatBudget(group);
  const date = formatDate(group.exchangeDate);

  return (
    <div className="space-y-5">
      <div>
        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">
          {statusLabels[group.status]}
        </span>
        <h1 className="mt-3 text-2xl font-semibold">{group.name}</h1>
        {(budget || date) && (
          <p className="mt-1 text-sm text-muted">
            {budget && `Бюджет ${budget}`}
            {budget && date && " · "}
            {date && `обмен ${date}`}
          </p>
        )}
        {group.description && <p className="mt-2 text-sm">{group.description}</p>}
      </div>
      <GroupTabs groupId={group.id} isOwner={group.ownerId === user.id} />
      {children}
    </div>
  );
}
