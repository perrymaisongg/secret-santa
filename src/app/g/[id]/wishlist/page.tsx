import { addWishlistItem, deleteWishlistItem } from "@/app/actions/wishlist";
import { ActionForm } from "@/components/action-form";
import { WishlistView } from "@/components/wishlist-view";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/groups";
import { requireUser } from "@/lib/session";

export default async function WishlistPage({ params }: PageProps<"/g/[id]/wishlist">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/wishlist`);
  const membership = await requireMembership(id, user.id);
  const items = await db.wishlistItem.findMany({
    where: { membershipId: membership.id },
    orderBy: { position: "asc" },
  });

  return (
    <div className="space-y-5">
      <section className="card">
        <h2 className="font-medium">Мой вишлист</h2>
        <p className="mt-1 mb-4 text-sm text-muted">Его увидит только ваш Тайный Санта.</p>
        <WishlistView
          items={items}
          currency={membership.group.currency}
          empty="Пока пусто. Добавьте пару идей, чтобы Санте было проще."
          renderActions={(item) => (
            <form action={deleteWishlistItem.bind(null, id, item.id)}>
              <button className="text-sm text-muted hover:text-accent" aria-label={`Удалить «${item.title}»`}>
                Удалить
              </button>
            </form>
          )}
        />
      </section>

      <section className="card">
        <h2 className="mb-4 font-medium">Добавить желание</h2>
        <ActionForm action={addWishlistItem.bind(null, id)} resetOnSuccess className="space-y-4">
          <div>
            <label className="label" htmlFor="title">Что хочется</label>
            <input id="title" name="title" required maxLength={200} placeholder="Тёплые носки с оленями" className="input" />
          </div>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <div>
              <label className="label" htmlFor="url">Ссылка</label>
              <input id="url" name="url" type="url" placeholder="https://..." className="input" />
            </div>
            <div>
              <label className="label" htmlFor="price">Примерная цена</label>
              <input id="price" name="price" type="number" min={0} inputMode="numeric" className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="note">Комментарий</label>
            <textarea id="note" name="note" rows={2} maxLength={1000} placeholder="Размер M, любой цвет кроме жёлтого" className="input" />
          </div>
          <button className="btn-primary">Добавить</button>
        </ActionForm>
      </section>
    </div>
  );
}
