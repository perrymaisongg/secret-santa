import { db } from "./db";
import { sendTelegramMessage, type TelegramButton } from "./telegram";

type Recipient = { id: string; telegramId: bigint; canNotify: boolean };

export async function notifyUser(
  user: Recipient,
  html: string,
  buttons?: TelegramButton | TelegramButton[],
): Promise<void> {
  // Тестовые пользователи (отрицательный id) и те, кто не разрешил сообщения
  if (!user.canNotify || user.telegramId <= 0n) return;
  const result = await sendTelegramMessage(user.telegramId, html, buttons);
  if (result === "blocked") {
    await db.user.update({ where: { id: user.id }, data: { canNotify: false } });
  }
}

export async function notifyMany(
  users: Recipient[],
  html: string | ((user: Recipient) => string),
  buttons?: TelegramButton | TelegramButton[],
): Promise<void> {
  await Promise.allSettled(
    users.map((u) => notifyUser(u, typeof html === "function" ? html(u) : html, buttons)),
  );
}
