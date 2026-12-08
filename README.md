# Тайный Санта

Жеребьёвка подарков с ограничениями для пар, вишлистами и анонимным чатом. Вход и уведомления через Telegram.

Стек: Next.js 16 (App Router) + кастомный сервер с Socket.IO, PostgreSQL + Prisma 7, Tailwind 4.

## Локальная разработка

```bash
npm install
npm run db:dev        # локальный Postgres через `prisma dev`, печатает DATABASE_URL
cp .env.example .env  # вписать DATABASE_URL, DB_POOL_MAX=1, ключи и DEV_LOGIN=1
npx prisma migrate dev
npm run dev           # http://localhost:3000
```

Telegram Login Widget работает только на домене, указанном боту, поэтому локально используется тестовый вход
(`DEV_LOGIN=1`, форма на странице `/login`).

```bash
npm test          # тесты алгоритма жеребьёвки
npm run typecheck
```

## Приватность

- Пары хранятся как `giverUserId` + зашифрованный получатель (`AES-256-GCM`). Подопечный находит свою пару по
  HMAC-хэшу, поэтому по таблице нельзя понять, кто кому дарит.
- Сообщения чата хранятся зашифрованными, сервер отдаёт их только участникам пары.
- Организатор управляет группой, но пар и переписки не видит до раскрытия.
- `ENCRYPTION_KEY` нельзя менять после первой жеребьёвки.

## Деплой на Railway

Сервисы в одном проекте:

1. **PostgreSQL** — плагин Railway.
2. **web** — этот репозиторий, конфиг `railway.json`. Переменные: `DATABASE_URL=${{Postgres.DATABASE_URL}}`,
   `APP_URL`, `SESSION_SECRET`, `ENCRYPTION_KEY`, `TELEGRAM_BOT_TOKEN`, `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`.
   Миграции применяются при старте, вебхук бота регистрируется автоматически.
3. **reminders** — тот же репозиторий, в настройках сервиса указать config path `railway.cron.json`.
   Переменные те же, кроме `NEXT_PUBLIC_*`. Раз в час рассылает напоминания за 3 дня до обмена.

В @BotFather: `/setdomain` — домен из `APP_URL`, иначе виджет входа не заработает.
