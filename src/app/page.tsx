import Link from "next/link";
import { redirect } from "next/navigation";
import { GiftIcon } from "@/components/icons";
import { getCurrentUser } from "@/lib/session";

const features = [
  ["Честная жеребьёвка", "Каждому выпадает один подопечный. Пары не видит никто, даже организатор."],
  ["Ограничения", "Пары и семьи можно объединить в набор, и они не выпадут друг другу."],
  ["Вишлисты", "Санта видит, что хочет получить его подопечный."],
  ["Анонимный чат", "Можно уточнить размер или любимый цвет, не раскрывая себя."],
];

export default async function Home() {
  if (await getCurrentUser()) redirect("/groups");

  return (
    <div className="space-y-10 pt-6">
      <section className="text-center">
        <GiftIcon className="mx-auto size-14 text-accent" />
        <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">Тайный Санта для своих</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">
          Создайте группу, позовите друзей по ссылке и проведите жеребьёвку в один клик.
        </p>
        <Link href="/login" className="btn-primary mt-6">
          Войти через Telegram
        </Link>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        {features.map(([title, text]) => (
          <div key={title} className="card">
            <h2 className="font-medium">{title}</h2>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
