import Link from "next/link";
import { leaveGroup, markGiftReady, revealSantas, runDraw } from "@/app/actions/groups";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { CopyButton } from "@/components/copy-button";
import { ChatIcon, GiftIcon } from "@/components/icons";
import { WishlistView } from "@/components/wishlist-view";
import {
  findAssignmentAsGiver,
  findAssignmentAsReceiver,
  receiverIdOf,
  unreadCount,
} from "@/lib/assignments";
import { db } from "@/lib/db";
import { displayName, requireMembership } from "@/lib/groups";
import { requireUser } from "@/lib/session";
import { appUrl } from "@/lib/urls";

export default async function GroupPage({ params }: PageProps<"/g/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group } = await requireMembership(id, user.id);
  const isOwner = group.ownerId === user.id;

  const memberships = await db.membership.findMany({
    where: { groupId: id },
    include: { user: true },
    orderBy: { joinedAt: "asc" },
  });

  return (
    <div className="space-y-5">
      {group.status === "OPEN" ? (
        <>
          <InviteCard inviteCode={group.inviteCode} />
          {isOwner ? (
            <DrawCard groupId={id} memberCount={memberships.length} />
          ) : (
            <div className="card text-sm text-muted">
              Ждём, пока организатор проведёт жеребьёвку. Пока можно заполнить{" "}
              <Link href={`/g/${id}/wishlist`} className="text-accent underline underline-offset-4">
                вишлист
              </Link>
              .
            </div>
          )}
        </>
      ) : (
        <>
          <RecipientCard
            groupId={id}
            userId={user.id}
            currency={group.currency}
            canMarkReady={group.status === "DRAWN"}
          />
          <SantaCard groupId={id} userId={user.id} revealed={group.status === "REVEALED"} />
          {isOwner && group.status === "DRAWN" && group.revealEnabled && (
            <div className="card flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">После обмена подарками можно показать всем, кто кому дарил.</p>
              <ConfirmButton
                action={revealSantas.bind(null, id)}
                confirm="Раскрыть всех Сант? Отменить это будет нельзя."
                className="btn-secondary"
              >
                Раскрыть Сант
              </ConfirmButton>
            </div>
          )}
          {group.status === "REVEALED" && <RevealList groupId={id} />}
        </>
      )}

      <section className="card">
        <h2 className="font-medium">Участники · {memberships.length}</h2>
        <ul className="mt-3 space-y-2">
          {memberships.map((m) => (
            <li key={m.id} className="flex items-center gap-3 text-sm">
              <Avatar user={m.user} />
              <span>{displayName(m.user)}</span>
              {m.userId === group.ownerId && <span className="text-xs text-muted">организатор</span>}
              {m.userId === user.id && <span className="text-xs text-muted">вы</span>}
            </li>
          ))}
        </ul>
        {!isOwner && group.status === "OPEN" && (
          <div className="mt-4 border-t border-border pt-4">
            <ConfirmButton action={leaveGroup.bind(null, id)} confirm="Выйти из группы?" className="text-sm text-muted hover:text-accent">
              Выйти из группы
            </ConfirmButton>
          </div>
        )}
      </section>
    </div>
  );
}

function InviteCard({ inviteCode }: { inviteCode: string }) {
  const link = appUrl(`/join/${inviteCode}`);
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-medium">Пригласить участников</h2>
        <p className="mt-1 text-sm text-muted">Отправьте ссылку друзьям. Присоединиться можно до жеребьёвки.</p>
      </div>
      <div className="flex gap-2">
        <input readOnly value={link} className="input font-mono text-xs" />
        <CopyButton text={link} className="btn-secondary shrink-0" />
      </div>
    </section>
  );
}

function DrawCard({ groupId, memberCount }: { groupId: string; memberCount: number }) {
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-medium">Жеребьёвка</h2>
        <p className="mt-1 text-sm text-muted">
          Когда все соберутся, проведите жеребьёвку. Пары не увидит никто, включая вас. Ограничения для пар и семей
          настраиваются в{" "}
          <Link href={`/g/${groupId}/settings`} className="text-accent underline underline-offset-4">
            настройках
          </Link>
          .
        </p>
      </div>
      <ActionForm
        action={runDraw.bind(null, groupId)}
        confirm={`Провести жеребьёвку для ${memberCount} участников? После неё новые участники не смогут присоединиться.`}
        className="space-y-2"
      >
        <button className="btn-primary" disabled={memberCount < 2}>
          Провести жеребьёвку
        </button>
      </ActionForm>
    </section>
  );
}

function ChatLink({ href, label, unread }: { href: string; label: string; unread: number }) {
  return (
    <Link href={href} className="btn-secondary">
      <ChatIcon className="size-4" />
      {label}
      {unread > 0 && (
        <span className="rounded-full bg-accent px-1.5 py-0.5 text-xs leading-none text-white">{unread}</span>
      )}
    </Link>
  );
}

async function RecipientCard({
  groupId,
  userId,
  currency,
  canMarkReady,
}: {
  groupId: string;
  userId: string;
  currency: string;
  canMarkReady: boolean;
}) {
  const assignment = await findAssignmentAsGiver(groupId, userId);
  if (!assignment) return null;

  const receiverId = receiverIdOf(assignment);
  const [receiver, membership, unread] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: receiverId } }),
    db.membership.findUnique({
      where: { groupId_userId: { groupId, userId: receiverId } },
      include: { wishlist: { orderBy: { position: "asc" } } },
    }),
    unreadCount(assignment.id, "recipient"),
  ]);

  return (
    <section className="card space-y-4 border-accent/40">
      <div className="flex items-center gap-4">
        <Avatar user={receiver} size="lg" />
        <div>
          <p className="text-sm text-muted">Вы — Тайный Санта для</p>
          <p className="text-xl font-semibold">{displayName(receiver)}</p>
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium">Вишлист</h3>
        <WishlistView
          items={membership?.wishlist ?? []}
          currency={currency}
          empty="Вишлист пока пуст. Можно спросить в чате, что подарить."
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ChatLink href={`/g/${groupId}/chat/recipient`} label="Написать подопечному" unread={unread} />
        {canMarkReady && <GiftReadyToggle groupId={groupId} ready={assignment.giftReadyAt !== null} />}
      </div>
    </section>
  );
}

function GiftReadyToggle({ groupId, ready }: { groupId: string; ready: boolean }) {
  if (!ready) {
    return (
      <form action={markGiftReady.bind(null, groupId, true)}>
        <button className="btn-secondary">
          <GiftIcon className="size-4" />
          Подарок готов
        </button>
      </form>
    );
  }
  return (
    <form action={markGiftReady.bind(null, groupId, false)} className="flex items-center gap-2 text-sm">
      <span className="font-medium text-pine">✓ Подарок готов, напоминаний не будет</span>
      <button className="text-muted hover:text-accent">Отменить</button>
    </form>
  );
}

async function SantaCard({ groupId, userId, revealed }: { groupId: string; userId: string; revealed: boolean }) {
  const assignment = await findAssignmentAsReceiver(groupId, userId);
  if (!assignment) return null;

  const [unread, santa] = await Promise.all([
    unreadCount(assignment.id, "santa"),
    revealed ? db.user.findUnique({ where: { id: assignment.giverUserId } }) : null,
  ]);

  return (
    <section className="card flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-medium">Ваш Тайный Санта</h2>
        <p className="mt-1 text-sm text-muted">
          {santa ? (
            <>
              Подарок вам готовил(а) <span className="font-medium text-foreground">{displayName(santa)}</span>
            </>
          ) : (
            "Кто он, вы узнаете позже. А пока можно написать ему анонимно."
          )}
        </p>
      </div>
      <ChatLink href={`/g/${groupId}/chat/santa`} label="Написать Санте" unread={unread} />
    </section>
  );
}

async function RevealList({ groupId }: { groupId: string }) {
  const assignments = await db.assignment.findMany({ where: { groupId } });
  const pairs = assignments.map((a) => ({ giver: a.giverUserId, receiver: receiverIdOf(a) }));
  const users = await db.user.findMany({
    where: { id: { in: pairs.flatMap((p) => [p.giver, p.receiver]) } },
  });
  const byId = new Map(users.map((u) => [u.id, u]));

  return (
    <section className="card">
      <h2 className="font-medium">Кто кому дарил</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {pairs.map((p) => {
          const giver = byId.get(p.giver);
          const receiver = byId.get(p.receiver);
          if (!giver || !receiver) return null;
          return (
            <li key={p.giver} className="flex flex-wrap items-center gap-2">
              <Avatar user={giver} />
              <span>{displayName(giver)}</span>
              <span className="text-muted">→</span>
              <Avatar user={receiver} />
              <span>{displayName(receiver)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
