import "server-only";
import { notFound } from "next/navigation";
import { db } from "./db";

export { displayName, formatBudget, formatDate, statusLabels } from "./format";

export async function getMembership(groupId: string, userId: string) {
  return db.membership.findUnique({
    where: { groupId_userId: { groupId, userId } },
    include: { group: true },
  });
}

/** Для страниц: участник группы или 404 (не раскрываем, что группа существует) */
export async function requireMembership(groupId: string, userId: string) {
  const membership = await getMembership(groupId, userId);
  if (!membership) notFound();
  return membership;
}
