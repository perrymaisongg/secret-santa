import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate, statusLabels } from "@/lib/groups";
import { requireUser } from "@/lib/session";

export default async function GroupsPage() {
  const user = await requireUser("/groups");
  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    include: { group: { include: { _count: { select: { memberships: true } } } } },
    orderBy: { joinedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Мои группы</h1>
        <Link href="/groups/new" className="btn-primary">
          Создать группу
        </Link>
      </div>

      {memberships.length === 0 ? (
        <div className="card text-center text-sm text-muted">
          Групп пока нет. Создайте свою или попросите у организатора ссылку-приглашение.
        </div>
      ) : (
        <ul className="space-y-3">
          {memberships.map(({ group }) => (
            <li key={group.id}>
              <Link href={`/g/${group.id}`} className="card block transition hover:border-accent/50">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{group.name}</p>
                    <p className="mt-1 text-sm text-muted">
                      {group._count.memberships} уч.
                      {group.exchangeDate && ` · обмен ${formatDate(group.exchangeDate)}`}
                      {group.ownerId === user.id && " · вы организатор"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">
                    {statusLabels[group.status]}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
