import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { GIFT_READY_CALLBACK_PREFIX, setGiftReady } from "@/lib/assignments";
import { db } from "@/lib/db";
import { answerCallbackQuery, editMessageButtons, sendTelegramMessage, webhookSecret } from "@/lib/telegram";
import { appUrl } from "@/lib/urls";

type Update = {
  message?: {
    chat: { id: number; type: string };
    from?: { id: number };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number };
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
};

function authorized(request: NextRequest) {
  const expected = webhookSecret();
  const actual = request.headers.get("x-telegram-bot-api-secret-token");
  if (!expected || !actual || actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

async function handleCallback(query: NonNullable<Update["callback_query"]>) {
  if (!query.data?.startsWith(GIFT_READY_CALLBACK_PREFIX)) {
    await answerCallbackQuery(query.id, "Эта кнопка больше не работает");
    return;
  }

  const groupId = query.data.slice(GIFT_READY_CALLBACK_PREFIX.length);
  const user = await db.user.findUnique({ where: { telegramId: BigInt(query.from.id) } });
  const updated = user ? await setGiftReady(groupId, user.id, true) : false;
  await answerCallbackQuery(
    query.id,
    updated ? "Отлично! Больше не напомню." : "Не получилось: жеребьёвку отменили или обмен уже прошёл.",
  );
  if (updated && query.message) {
    await editMessageButtons(query.message.chat.id, query.message.message_id, {
      text: "✓ Подарок готов · открыть группу",
      url: appUrl(`/g/${groupId}`),
    });
  }
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return new NextResponse(null, { status: 401 });

  const update = (await request.json()) as Update;
  if (update.callback_query) {
    await handleCallback(update.callback_query);
    return NextResponse.json({ ok: true });
  }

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
