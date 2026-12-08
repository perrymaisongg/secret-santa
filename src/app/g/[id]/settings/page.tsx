import { notFound } from "next/navigation";
import {
  cancelDraw,
  createExclusionSet,
  deleteExclusionSet,
  deleteGroup,
  regenerateInvite,
  removeMember,
  updateGroup,
} from "@/app/actions/groups";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { GroupSettingsFields } from "@/components/group-settings-fields";
import { db } from "@/lib/db";
import { displayName, requireMembership } from "@/lib/groups";
import { requireUser } from "@/lib/session";

export default async function SettingsPage({ params }: PageProps<"/g/[id]/settings">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/settings`);
  const { group } = await requireMembership(id, user.id);
  if (group.ownerId !== user.id) notFound();

  const isOpen = group.status === "OPEN";
  const [memberships, sets] = await Promise.all([
    db.membership.findMany({ where: { groupId: id }, include: { user: true }, orderBy: { joinedAt: "asc" } }),
    db.exclusionSet.findMany({
      where: { groupId: id },
      include: { members: { include: { membership: { include: { user: true } } } } },
    }),
  ]);

  return (
    <div className="space-y-5">
      <section className="card">
        <h2 className="mb-4 font-medium">Параметры группы</h2>
        <ActionForm action={updateGroup.bind(null, id)} className="space-y-4" successMessage="Сохранено">
          <GroupSettingsFields defaults={group} lockDrawRules={!isOpen} />
          <button className="btn-primary">Сохранить</button>
        </ActionForm>
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-medium">Ограничения</h2>
          <p className="mt-1 text-sm text-muted">
            Участники из одного набора не выпадут друг другу. Например, пара или семья.
            {!isOpen && " Ограничения меняются только до жеребьёвки."}
          </p>
        </div>

        {sets.length > 0 && (
          <ul className="space-y-2">
            {sets.map((set) => (
              <li key={set.id} className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm">
                <span>
                  {set.name && <span className="font-medium">{set.name}: </span>}
                  {set.members.map((m) => displayName(m.membership.user)).join(", ")}
                </span>
                {isOpen && (
                  <form action={deleteExclusionSet.bind(null, id, set.id)}>
                    <button className="text-muted hover:text-accent">Удалить</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {isOpen && (
          <ActionForm action={createExclusionSet.bind(null, id)} resetOnSuccess className="space-y-3 border-t border-border pt-4">
            <p className="text-sm font-medium">Новый набор</p>
            <input name="name" maxLength={60} placeholder="Название, например «Аня и Петя»" className="input" />
            <div className="grid gap-2 sm:grid-cols-2">
              {memberships.map((m) => (
                <label key={m.id} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                  <input type="checkbox" name="membershipId" value={m.id} className="size-4 accent-[var(--accent)]" />
                  {displayName(m.user)}
                </label>
              ))}
            </div>
            <button className="btn-secondary">Добавить набор</button>
          </ActionForm>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-medium">Участники</h2>
        <ul className="space-y-2">
          {memberships.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-3">
                <Avatar user={m.user} />
                {displayName(m.user)}
                {!m.user.canNotify && m.user.telegramId > 0n && (
                  <span className="text-xs text-muted">уведомления выключены</span>
                )}
              </span>
              {isOpen && m.userId !== user.id && (
                <ConfirmButton
                  action={removeMember.bind(null, id, m.id)}
                  confirm={`Удалить ${displayName(m.user)} из группы?`}
                  className="text-muted hover:text-accent"
                >
                  Удалить
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
        {!isOpen && <p className="text-sm text-muted">Состав меняется только до жеребьёвки.</p>}
      </section>

      <section className="card space-y-3 border-accent/30">
        <h2 className="font-medium">Опасная зона</h2>
        <div className="flex flex-wrap gap-2">
          {isOpen && (
            <ConfirmButton
              action={regenerateInvite.bind(null, id)}
              confirm="Старая ссылка-приглашение перестанет работать. Продолжить?"
              className="btn-secondary"
            >
              Обновить ссылку-приглашение
            </ConfirmButton>
          )}
          {group.status === "DRAWN" && (
            <ConfirmButton
              action={cancelDraw.bind(null, id)}
              confirm="Отменить жеребьёвку? Все пары и переписка будут удалены, участники получат уведомление."
              className="btn-danger"
            >
              Отменить жеребьёвку
            </ConfirmButton>
          )}
          <ConfirmButton
            action={deleteGroup.bind(null, id)}
            confirm="Удалить группу навсегда вместе с вишлистами и перепиской?"
            className="btn-danger"
          >
            Удалить группу
          </ConfirmButton>
        </div>
      </section>
    </div>
  );
}
