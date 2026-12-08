import { redirect } from "next/navigation";
import { TelegramLogin } from "@/components/telegram-login";
import { isDevLoginEnabled } from "@/lib/dev-login";
import { getCurrentUser } from "@/lib/session";
import { appUrl, safeNextPath } from "@/lib/urls";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);

  if (await getCurrentUser()) redirect(nextPath);

  const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  const authUrl = appUrl(`/api/auth/telegram?next=${encodeURIComponent(nextPath)}`);

  return (
    <div className="mx-auto max-w-sm space-y-6 pt-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Вход</h1>
        <p className="mt-2 text-sm text-muted">
          Входим через Telegram. В нём же бот будет присылать уведомления о жеребьёвке и сообщениях.
        </p>
      </div>

      {error === "telegram" && (
        <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          Не удалось подтвердить вход через Telegram. Попробуйте ещё раз.
        </p>
      )}

      <div className="card">
        {botUsername ? (
          <TelegramLogin botUsername={botUsername} authUrl={authUrl} />
        ) : (
          <p className="text-center text-sm text-muted">Бот для входа ещё не настроен.</p>
        )}
      </div>

      {isDevLoginEnabled() && (
        <form action="/api/auth/dev" method="get" className="card space-y-3">
          <p className="text-sm font-medium">Тестовый вход (только для разработки)</p>
          <input type="hidden" name="next" value={nextPath} />
          <input name="name" required placeholder="Имя тестового пользователя" className="input" />
          <button className="btn-secondary w-full">Войти</button>
        </form>
      )}
    </div>
  );
}
