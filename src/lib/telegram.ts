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
      allowed_updates: ["message"],
    }),
  });
  if (!res.ok) console.error("Telegram setWebhook failed", res.status, await res.text());
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export type SendResult = "sent" | "blocked" | "failed";

export async function sendTelegramMessage(
  chatId: bigint | number,
  html: string,
  button?: { text: string; url: string },
): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return "failed";

  // Telegram не принимает localhost в кнопках-ссылках
  const canUseButton = button && button.url.startsWith("https://");
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId.toString(),
      text: html,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: canUseButton
        ? { inline_keyboard: [[{ text: button.text, url: button.url }]] }
        : undefined,
    }),
  }).catch(() => null);

  if (!res) return "failed";
  if (res.ok) return "sent";
  return res.status === 403 ? "blocked" : "failed";
}
