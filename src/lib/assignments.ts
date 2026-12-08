import { decrypt, lookupHash } from "./crypto";
import { db } from "./db";

export type ChatSide = "recipient" | "santa";

export function receiverHash(groupId: string, userId: string) {
  return lookupHash("receiver", groupId, userId);
}

/** Пара, где пользователь — Санта */
export async function findAssignmentAsGiver(groupId: string, userId: string) {
  return db.assignment.findUnique({
    where: { groupId_giverUserId: { groupId, giverUserId: userId } },
  });
}

/** Пара, где пользователь — подопечный. Даритель из неё не должен уходить на клиент */
export async function findAssignmentAsReceiver(groupId: string, userId: string) {
  return db.assignment.findUnique({
    where: { groupId_receiverHash: { groupId, receiverHash: receiverHash(groupId, userId) } },
  });
}

export async function findAssignment(groupId: string, userId: string, side: ChatSide) {
  return side === "recipient"
    ? findAssignmentAsGiver(groupId, userId)
    : findAssignmentAsReceiver(groupId, userId);
}

export const GIFT_READY_CALLBACK_PREFIX = "gift_ready:";

export async function setGiftReady(groupId: string, userId: string, ready: boolean): Promise<boolean> {
  const { count } = await db.assignment.updateMany({
    where: { groupId, giverUserId: userId, group: { status: "DRAWN" } },
    data: { giftReadyAt: ready ? new Date() : null },
  });
  return count > 0;
}

export function receiverIdOf(assignment: { receiverEnc: string }): string {
  return decrypt(assignment.receiverEnc);
}

export async function unreadCount(assignmentId: string, side: ChatSide) {
  return db.message.count({
    where: { assignmentId, readAt: null, fromSanta: side === "santa" },
  });
}
