import "../src/server/env";
import { GIFT_READY_CALLBACK_PREFIX } from "../src/lib/assignments";
import { db } from "../src/lib/db";
import { formatDate } from "../src/lib/format";
import { notifyMany } from "../src/lib/notify";
import { escapeHtml } from "../src/lib/telegram";
import { appUrl } from "../src/lib/urls";

const REMIND_DAYS_BEFORE = 3;
const FINAL_REMIND_DAYS_BEFORE = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = "Asia/Yerevan";

function daysWord(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "день";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "дня";
  return "дней";
}

function whenWord(days: number) {
  if (days === 0) return "сегодня";
  if (days === 1) return "завтра";
  return `через ${days} ${daysWord(days)}`;
}

async function main() {
  // exchangeDate хранится как полночь UTC календарного дня, поэтому сегодняшнюю дату приводим к тому же виду
  const today = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date()));

  const groups = await db.group.findMany({
    where: {
      status: "DRAWN",
      exchangeDate: { gte: new Date(today), lte: new Date(today + REMIND_DAYS_BEFORE * DAY_MS) },
      OR: [{ reminderSentAt: null }, { finalReminderSentAt: null }],
    },
    include: {
      memberships: { include: { user: true } },
      assignments: { where: { giftReadyAt: { not: null } }, select: { giverUserId: true } },
    },
  });

  let sent = 0;
  for (const group of groups) {
    const days = Math.round((group.exchangeDate!.getTime() - today) / DAY_MS);
    const final = days <= FINAL_REMIND_DAYS_BEFORE;
    if (final ? group.finalReminderSentAt : group.reminderSentAt) continue;

    const ready = new Set(group.assignments.map((a) => a.giverUserId));
    const recipients = group.memberships.map((m) => m.user).filter((u) => !ready.has(u.id));
    await notifyMany(
      recipients,
      `Обмен подарками в группе «${escapeHtml(group.name)}» ${whenWord(days)}, ${formatDate(group.exchangeDate)}. Подарок готов?`,
      [
        { text: "Вишлист подопечного", url: appUrl(`/g/${group.id}`) },
        { text: "Подарок готов, не напоминать", callbackData: `${GIFT_READY_CALLBACK_PREFIX}${group.id}` },
      ],
    );

    const now = new Date();
    await db.group.update({
      where: { id: group.id },
      data: final ? { reminderSentAt: now, finalReminderSentAt: now } : { reminderSentAt: now },
    });
    sent += 1;
    console.log(
      `reminded group ${group.id} (${final ? "final" : "first"}): ${recipients.length} of ${group.memberships.length} members`,
    );
  }
  console.log(`done, groups: ${sent}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
