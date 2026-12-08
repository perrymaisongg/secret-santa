import type { ReactNode } from "react";

type Item = {
  id: string;
  title: string;
  url: string | null;
  price: number | null;
  note: string | null;
};

export function WishlistView({
  items,
  currency,
  empty,
  renderActions,
}: {
  items: Item[];
  currency: string;
  empty: string;
  renderActions?: (item: Item) => ReactNode;
}) {
  if (items.length === 0) return <p className="text-sm text-muted">{empty}</p>;

  const price = (value: number) =>
    new Intl.NumberFormat("ru-RU", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);

  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="font-medium break-words">
              {item.url ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
                  {item.title}
                </a>
              ) : (
                item.title
              )}
              {item.price != null && <span className="ml-2 text-sm font-normal text-muted">~{price(item.price)}</span>}
            </p>
            {item.note && <p className="mt-0.5 text-sm break-words text-muted">{item.note}</p>}
          </div>
          {renderActions?.(item)}
        </li>
      ))}
    </ul>
  );
}
