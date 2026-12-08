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

Инфраструктура описана в `.railway/railway.ts`: база `postgres`, сервис `web` и cron-сервис `reminders`
(в 11:00 по Еревану напоминает об обмене за 3 дня и за день, кроме тех, кто отметил «Подарок готов»). Миграции применяются при старте `web`,
вебхук бота регистрируется автоматически.

```bash
railway config plan    # посмотреть изменения
railway config apply   # применить
```

Секреты в файле помечены `preserve()` и задаются отдельно:

```bash
railway variable set -s web SESSION_SECRET=... ENCRYPTION_KEY=... TELEGRAM_BOT_TOKEN=... TELEGRAM_BOT_USERNAME=...
```

В @BotFather: `/setdomain` — домен сервиса `web`, иначе виджет входа не заработает.

На Windows SDK не находит `railway.cmd`; перед `railway config ...` нужно указать путь к бинарнику:
`$env:_ = "$env:APPDATA\npm\node_modules\@railway\cli\bin\railway.exe"`.
