import { db } from "./db";
import { sendTelegramMessage } from "./telegram";

type Recipient = { id: string; telegramId: bigint; canNotify: boolean };

export async function notifyUser(
  user: Recipient,
  html: string,
  button?: { text: string; url: string },
): Promise<void> {
  // Тестовые пользователи (отрицательный id) и те, кто не разрешил сообщения
  if (!user.canNotify || user.telegramId <= 0n) return;
  const result = await sendTelegramMessage(user.telegramId, html, button);
  if (result === "blocked") {
    await db.user.update({ where: { id: user.id }, data: { canNotify: false } });
  }
}

export async function notifyMany(
  users: Recipient[],
  html: string | ((user: Recipient) => string),
  button?: { text: string; url: string },
): Promise<void> {
  await Promise.allSettled(
    users.map((u) => notifyUser(u, typeof html === "function" ? html(u) : html, button)),
  );
}
