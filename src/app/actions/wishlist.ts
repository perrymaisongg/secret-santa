"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getMembership } from "@/lib/groups";
import { getCurrentUser } from "@/lib/session";
import type { ActionState } from "./types";

const itemSchema = z.object({
  title: z.string().trim().min(1, "Напишите, что хотите получить").max(200),
  url: z
    .url({ protocol: /^https?$/, error: "Ссылка должна начинаться с http:// или https://" })
    .max(2000)
    .optional(),
  price: z.coerce.number().int().min(0).max(10_000_000).optional(),
  note: z.string().trim().max(1000).optional(),
});

async function requireOwnMembership(groupId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const membership = await getMembership(groupId, user.id);
  if (!membership) throw new Error("Forbidden");
  return membership;
}

export async function addWishlistItem(
  groupId: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const membership = await requireOwnMembership(groupId);
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
  };
  const parsed = itemSchema.safeParse({
    title: formData.get("title") ?? "",
    url: text("url"),
    price: text("price"),
    note: text("note"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const count = await db.wishlistItem.count({ where: { membershipId: membership.id } });
  if (count >= 30) return { error: "В вишлисте может быть не больше 30 пунктов" };

  await db.wishlistItem.create({
    data: { ...parsed.data, membershipId: membership.id, position: count },
  });
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

export async function deleteWishlistItem(groupId: string, itemId: string): Promise<void> {
  const membership = await requireOwnMembership(groupId);
  await db.wishlistItem.deleteMany({ where: { id: itemId, membershipId: membership.id } });
  revalidatePath(`/g/${groupId}`, "layout");
}
