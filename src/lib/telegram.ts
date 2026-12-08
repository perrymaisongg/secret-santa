import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type TelegramLoginData = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
};

const LOGIN_MAX_AGE_SECONDS = 60 * 60 * 24;

/** Проверка подписи Telegram Login Widget: https://core.telegram.org/widgets/login#checking-authorization */
export function verifyTelegramLogin(params: URLSearchParams): TelegramLoginData | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const hash = params.get("hash");
  if (!token || !hash) return null;

  const fields = ["id", "first_name", "last_name", "username", "photo_url", "auth_date"];
  const dataCheckString = fields
    .filter((f) => params.has(f))
    .sort()
    .map((f) => `${f}=${params.get(f)}`)
    .join("\n");

  const secretKey = createHash("sha256").update(token).digest();
  const expected = createHmac("sha256", secretKey).update(dataCheckString).digest();
  const actual = Buffer.from(hash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  const authDate = Number(params.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > LOGIN_MAX_AGE_SECONDS) return null;

  return {
    id: Number(params.get("id")),
    first_name: params.get("first_name") ?? "",
    last_name: params.get("last_name") ?? undefined,
    username: params.get("username") ?? undefined,
    photo_url: params.get("photo_url") ?? undefined,
    auth_date: authDate,
  };
}

export function webhookSecret(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  return createHash("sha256").update(`webhook:${token}`).digest("hex").slice(0, 48);
}

/** Регистрирует вебхук бота; Telegram принимает только https-адреса */
export async function ensureWebhook(): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const base = process.env.APP_URL;
  if (!token || !base?.startsWith("https://")) return;
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: new URL("/api/telegram/webhook", base).toString(),
      secret_token: webhookSecret(),
      allowed_updates: ["message", "callback_query"],
    }),
  });
  if (!res.ok) console.error("Telegram setWebhook failed", res.status, await res.text());
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export type SendResult = "sent" | "blocked" | "failed";

export type TelegramButton = { text: string; url: string } | { text: string; callbackData: string };

async function callTelegram(method: string, body: object): Promise<Response | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
}

export function inlineKeyboard(buttons: TelegramButton | TelegramButton[] | undefined) {
  const rows = [buttons ?? []]
    .flat()
    // Telegram не принимает localhost в кнопках-ссылках
    .filter((b) => !("url" in b) || b.url.startsWith("https://"))
    .map((b) => ["url" in b ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.callbackData }]);
  return rows.length > 0 ? { inline_keyboard: rows } : undefined;
}

export async function sendTelegramMessage(
  chatId: bigint | number,
  html: string,
  buttons?: TelegramButton | TelegramButton[],
): Promise<SendResult> {
  const res = await callTelegram("sendMessage", {
    chat_id: chatId.toString(),
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: inlineKeyboard(buttons),
  });

  if (!res) return "failed";
  if (res.ok) return "sent";
  return res.status === 403 ? "blocked" : "failed";
}

export async function answerCallbackQuery(callbackQueryId: string, text: string): Promise<void> {
  await callTelegram("answerCallbackQuery", { callback_query_id: callbackQueryId, text });
}

export async function editMessageButtons(
  chatId: number,
  messageId: number,
  buttons: TelegramButton | TelegramButton[] | undefined,
): Promise<void> {
  await callTelegram("editMessageReplyMarkup", {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: inlineKeyboard(buttons) ?? { inline_keyboard: [] },
  });
}
