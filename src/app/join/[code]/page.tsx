import Link from "next/link";
import { redirect } from "next/navigation";
import { joinGroup } from "@/app/actions/groups";
import { GiftIcon } from "@/components/icons";
import { db } from "@/lib/db";
import { displayName, formatBudget, formatDate, getMembership } from "@/lib/groups";
import { requireUser } from "@/lib/session";

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const user = await requireUser(`/join/${code}`);

  const group = await db.group.findUnique({
    where: { inviteCode: code },
    include: { owner: true, _count: { select: { memberships: true } } },
  });

  if (!group) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="font-medium">Приглашение не найдено</p>
        <p className="mt-1 text-sm text-muted">Возможно, организатор обновил ссылку. Попросите новую.</p>
      </div>
    );
  }

  if (await getMembership(group.id, user.id)) redirect(`/g/${group.id}`);

  const budget = formatBudget(group);
  const date = formatDate(group.exchangeDate);

  return (
    <div className="card mx-auto max-w-md space-y-4 text-center">
      <GiftIcon className="mx-auto size-10 text-accent" />
      <div>
        <p className="text-sm text-muted">{displayName(group.owner)} приглашает вас в группу</p>
        <h1 className="mt-1 text-2xl font-semibold">{group.name}</h1>
      </div>
      {group.description && <p className="text-sm">{group.description}</p>}
      <p className="text-sm text-muted">
        Участников: {group._count.memberships}
        {budget && ` · бюджет ${budget}`}
        {date && ` · обмен ${date}`}
      </p>
      {group.status === "OPEN" ? (
        <form action={joinGroup.bind(null, code)}>
          <button className="btn-primary w-full">Присоединиться</button>
        </form>
      ) : (
        <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          Жеребьёвка уже прошла, присоединиться нельзя.
        </p>
      )}
      <Link href="/groups" className="block text-sm text-muted hover:text-foreground">
        К моим группам
      </Link>
    </div>
  );
}
