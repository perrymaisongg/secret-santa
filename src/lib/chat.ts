import type { ChatSide } from "./assignments";
import type { ChatMessage } from "./chat-shared";
import { decrypt } from "./crypto";

export { MAX_MESSAGE_LENGTH, type ChatMessage } from "./chat-shared";

export function toChatMessage(m: { id: string; textEnc: string; fromSanta: boolean; createdAt: Date }): ChatMessage {
  return { id: m.id, text: decrypt(m.textEnc), fromSanta: m.fromSanta, createdAt: m.createdAt.toISOString() };
}

export function otherSide(side: ChatSide): ChatSide {
  return side === "recipient" ? "santa" : "recipient";
}

/** Сообщения, адресованные стороне side (то есть написанные собеседником) */
export function incomingFilter(side: ChatSide) {
  return { fromSanta: side === "santa" };
}
