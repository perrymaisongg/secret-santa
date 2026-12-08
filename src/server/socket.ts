import type { Server as HttpServer } from "node:http";
import { parseCookie } from "cookie";
import { Server } from "socket.io";
import { z } from "zod";
import { findAssignment, receiverIdOf, type ChatSide } from "@/lib/assignments";
import { incomingFilter, MAX_MESSAGE_LENGTH, otherSide, toChatMessage } from "@/lib/chat";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { displayName } from "@/lib/format";
import { notifyUser } from "@/lib/notify";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { escapeHtml } from "@/lib/telegram";
import { appUrl } from "@/lib/urls";

const threadSchema = z.object({
  groupId: z.string().min(1).max(64),
  side: z.enum(["recipient", "santa"]),
});
const sendSchema = threadSchema.extend({
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

type Ack = (response: { ok: boolean; error?: string }) => void;

const NOTIFY_COOLDOWN_MS = 5 * 60 * 1000;
const lastNotified = new Map<string, number>();

function room(assignmentId: string, side: ChatSide) {
  return `chat:${assignmentId}:${side}`;
}

async function resolveThread(userId: string, groupId: string, side: ChatSide) {
  const group = await db.group.findUnique({ where: { id: groupId }, select: { status: true, name: true } });
  if (!group || group.status === "OPEN") return null;
  const assignment = await findAssignment(groupId, userId, side);
  return assignment ? { assignment, group } : null;
}

export function attachSocketServer(httpServer: HttpServer) {
  // destroyUpgrade: false — иначе Socket.IO рвёт чужие WebSocket-соединения, включая HMR Next.js
  const io = new Server(httpServer, { serveClient: false, destroyUpgrade: false });

  io.use(async (socket, next) => {
    const cookies = parseCookie(socket.handshake.headers.cookie ?? "");
    const userId = await verifySessionToken(cookies[SESSION_COOKIE]);
    if (!userId) return next(new Error("unauthorized"));
    socket.data.userId = userId;
    next();
  });

  io.on("connection", (socket) => {
    const userId: string = socket.data.userId;

    socket.on("join", async (payload: unknown, ack: Ack) => {
      const parsed = threadSchema.safeParse(payload);
      if (!parsed.success) return ack?.({ ok: false, error: "bad_request" });
      const { groupId, side } = parsed.data;
      const thread = await resolveThread(userId, groupId, side);
      if (!thread) return ack?.({ ok: false, error: "not_found" });
      await socket.join(room(thread.assignment.id, side));
      ack?.({ ok: true });
    });

    socket.on("read", async (payload: unknown) => {
      const parsed = threadSchema.safeParse(payload);
      if (!parsed.success) return;
      const { groupId, side } = parsed.data;
      const thread = await resolveThread(userId, groupId, side);
      if (!thread) return;
      await db.message.updateMany({
        where: { assignmentId: thread.assignment.id, readAt: null, ...incomingFilter(side) },
        data: { readAt: new Date() },
      });
    });

    socket.on("send", async (payload: unknown, ack: Ack) => {
      try {
        const parsed = sendSchema.safeParse(payload);
        if (!parsed.success) return ack?.({ ok: false, error: "bad_request" });
        const { groupId, side, text } = parsed.data;
        const thread = await resolveThread(userId, groupId, side);
        if (!thread) return ack?.({ ok: false, error: "not_found" });

        const { assignment, group } = thread;
        const message = await db.message.create({
          data: { assignmentId: assignment.id, fromSanta: side === "recipient", textEnc: encrypt(text) },
        });
        const dto = toChatMessage(message);
        io.to(room(assignment.id, "recipient")).to(room(assignment.id, "santa")).emit("message", dto);
        ack?.({ ok: true });

        const peerSide = otherSide(side);
        const peerOnline = (io.sockets.adapter.rooms.get(room(assignment.id, peerSide))?.size ?? 0) > 0;
        const key = `${assignment.id}:${peerSide}`;
        if (peerOnline || Date.now() - (lastNotified.get(key) ?? 0) < NOTIFY_COOLDOWN_MS) return;
        lastNotified.set(key, Date.now());

        // Собеседник отправителя: подопечный, если пишет Санта, и наоборот
        const peerId = side === "recipient" ? receiverIdOf(assignment) : assignment.giverUserId;
        const peer = await db.user.findUnique({ where: { id: peerId } });
        if (!peer) return;
        const from =
          side === "recipient"
            ? "Ваш Тайный Санта"
            : `Ваш подопечный ${escapeHtml(displayName((await db.user.findUnique({ where: { id: userId } }))!))}`;
        const preview = text.length > 200 ? `${text.slice(0, 200)}…` : text;
        await notifyUser(
          peer,
          `${from} пишет вам в группе «${escapeHtml(group.name)}»:\n\n<i>${escapeHtml(preview)}</i>`,
          { text: "Ответить", url: appUrl(`/g/${groupId}/chat/${peerSide}`) },
        );
      } catch (error) {
        console.error("chat send failed", error);
        ack?.({ ok: false, error: "server_error" });
      }
    });
  });

  return io;
}
