export function displayName(user: { firstName: string; lastName: string | null }) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ");
}

export function formatBudget(group: { budget: number | null; currency: string }) {
  if (group.budget == null) return null;
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: group.currency,
    maximumFractionDigits: 0,
  }).format(group.budget);
}

export function formatDate(date: Date | null) {
  if (!date) return null;
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export const statusLabels = {
  OPEN: "Набор участников",
  DRAWN: "Жеребьёвка проведена",
  REVEALED: "Санты раскрыты",
} as const;
