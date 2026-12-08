import Link from "next/link";
import { notFound } from "next/navigation";
import { ChatRoom } from "@/components/chat-room";
import { findAssignment, receiverIdOf, type ChatSide } from "@/lib/assignments";
import { incomingFilter, toChatMessage } from "@/lib/chat";
import { db } from "@/lib/db";
import { displayName, requireMembership } from "@/lib/groups";
import { requireUser } from "@/lib/session";

const HISTORY_LIMIT = 300;

export default async function ChatPage({ params }: PageProps<"/g/[id]/chat/[with]">) {
  const { id, with: withParam } = await params;
  if (withParam !== "recipient" && withParam !== "santa") notFound();
  const side: ChatSide = withParam;

  const user = await requireUser(`/g/${id}/chat/${side}`);
  const { group } = await requireMembership(id, user.id);
  if (group.status === "OPEN") notFound();

  const assignment = await findAssignment(id, user.id, side);
  if (!assignment) notFound();

  let title = "Тайный Санта";
  if (side === "recipient") {
    const receiver = await db.user.findUniqueOrThrow({ where: { id: receiverIdOf(assignment) } });
    title = displayName(receiver);
  } else if (group.status === "REVEALED") {
    const santa = await db.user.findUnique({ where: { id: assignment.giverUserId } });
    if (santa) title = `${displayName(santa)} (ваш Санта)`;
  }

  const [recent] = await Promise.all([
    db.message.findMany({
      where: { assignmentId: assignment.id },
      orderBy: { createdAt: "desc" },
      take: HISTORY_LIMIT,
    }),
    db.message.updateMany({
      where: { assignmentId: assignment.id, readAt: null, ...incomingFilter(side) },
      data: { readAt: new Date() },
    }),
  ]);

  const hint =
    side === "recipient"
      ? "Подопечный не знает, кто вы. Не подписывайтесь, чтобы сохранить интригу."
      : "Ваш Санта видит ваше имя, а вы его нет.";

  return (
    <div className="space-y-3">
      <Link href={`/g/${id}`} className="text-sm text-muted hover:text-foreground">
        ← К группе
      </Link>
      <ChatRoom
        groupId={id}
        side={side}
        title={title}
        hint={hint}
        initialMessages={recent.reverse().map(toChatMessage)}
      />
    </div>
  );
}
