import "../src/server/env";
import { db } from "../src/lib/db";
import { formatDate } from "../src/lib/format";
import { notifyMany } from "../src/lib/notify";
import { escapeHtml } from "../src/lib/telegram";
import { appUrl } from "../src/lib/urls";

const REMIND_DAYS_BEFORE = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = "Asia/Yerevan";

function daysWord(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "день";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "дня";
  return "дней";
}

async function main() {
  // exchangeDate хранится как полночь UTC календарного дня, поэтому сегодняшнюю дату приводим к тому же виду
  const today = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date()));

  const groups = await db.group.findMany({
    where: {
      status: "DRAWN",
      reminderSentAt: null,
      exchangeDate: { gte: new Date(today), lte: new Date(today + REMIND_DAYS_BEFORE * DAY_MS) },
    },
    include: { memberships: { include: { user: true } } },
  });

  for (const group of groups) {
    const days = Math.round((group.exchangeDate!.getTime() - today) / DAY_MS);
    const when = days === 0 ? "сегодня" : `через ${days} ${daysWord(days)}`;
    await notifyMany(
      group.memberships.map((m) => m.user),
      `Обмен подарками в группе «${escapeHtml(group.name)}» ${when}, ${formatDate(group.exchangeDate)}. Подарок готов?`,
      { text: "Вишлист подопечного", url: appUrl(`/g/${group.id}`) },
    );
    await db.group.update({ where: { id: group.id }, data: { reminderSentAt: new Date() } });
    console.log(`reminded group ${group.id} (${group.memberships.length} members)`);
  }
  console.log(`done, groups: ${groups.length}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
