import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { sendTelegramMessage, webhookSecret } from "@/lib/telegram";
import { appUrl } from "@/lib/urls";

type Update = {
  message?: {
    chat: { id: number; type: string };
    from?: { id: number };
    text?: string;
  };
};

function authorized(request: NextRequest) {
  const expected = webhookSecret();
  const actual = request.headers.get("x-telegram-bot-api-secret-token");
  if (!expected || !actual || actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return new NextResponse(null, { status: 401 });

  const update = (await request.json()) as Update;
  const message = update.message;
  if (!message?.from || message.chat.type !== "private") return NextResponse.json({ ok: true });

  const site = appUrl("/");
  const user = await db.user.findUnique({ where: { telegramId: BigInt(message.from.id) } });

  if (message.text?.startsWith("/start")) {
    if (user) {
      await db.user.update({ where: { id: user.id }, data: { canNotify: true } });
      await sendTelegramMessage(
        message.chat.id,
        "Уведомления включены. Здесь будут новости о жеребьёвке и сообщения в чатах.",
        { text: "Открыть Тайного Санту", url: appUrl("/groups") },
      );
    } else {
      await sendTelegramMessage(
        message.chat.id,
        `Привет! Это бот Тайного Санты. Войдите на сайте через Telegram, и сюда начнут приходить уведомления.\n${site}`,
        { text: "Открыть сайт", url: site },
      );
    }
  } else {
    await sendTelegramMessage(
      message.chat.id,
      "Я только присылаю уведомления. Переписка с Сантой и подопечным идёт на сайте.",
      { text: "Открыть сайт", url: appUrl("/groups") },
    );
  }

  return NextResponse.json({ ok: true });
}
