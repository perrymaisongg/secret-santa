"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { receiverHash, setGiftReady } from "@/lib/assignments";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { draw, type DrawFailure } from "@/lib/draw";
import { displayName, getMembership } from "@/lib/groups";
import { notifyMany, notifyUser } from "@/lib/notify";
import { getCurrentUser } from "@/lib/session";
import { escapeHtml } from "@/lib/telegram";
import { appUrl } from "@/lib/urls";
import type { ActionState } from "./types";

const settingsSchema = z.object({
  name: z.string().trim().min(1, "Укажите название").max(80),
  description: z.string().trim().max(500).optional(),
  budget: z.coerce.number().int().min(0).max(10_000_000).optional(),
  currency: z.enum(["RUB", "USD", "EUR", "KZT", "BYN", "UAH", "GEL", "AMD", "AED"]),
  exchangeDate: z.iso.date().optional(),
  avoidMutualPairs: z.boolean(),
  revealEnabled: z.boolean(),
});

function parseSettings(formData: FormData) {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" && value.trim() !== "" ? value : undefined;
  };
  return settingsSchema.safeParse({
    name: formData.get("name") ?? "",
    description: text("description"),
    budget: text("budget"),
    currency: text("currency") ?? "RUB",
    exchangeDate: text("exchangeDate"),
    avoidMutualPairs: formData.get("avoidMutualPairs") === "on",
    revealEnabled: formData.get("revealEnabled") === "on",
  });
}

function newInviteCode() {
  return randomBytes(8).toString("base64url");
}

async function requireUserForAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

async function requireOwner(groupId: string) {
  const user = await requireUserForAction();
  const membership = await getMembership(groupId, user.id);
  if (!membership || membership.group.ownerId !== user.id) {
    throw new Error("Forbidden");
  }
  return { user, group: membership.group };
}

function refreshGroup(groupId: string) {
  revalidatePath(`/g/${groupId}`, "layout");
}

export async function createGroup(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const parsed = parseSettings(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { exchangeDate, ...data } = parsed.data;
  const group = await db.group.create({
    data: {
      ...data,
      exchangeDate: exchangeDate ? new Date(exchangeDate) : null,
      ownerId: user.id,
      inviteCode: newInviteCode(),
      memberships: { create: { userId: user.id } },
    },
  });
  redirect(`/g/${group.id}`);
}

export async function updateGroup(
  groupId: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { group } = await requireOwner(groupId);
  const parsed = parseSettings(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { exchangeDate, avoidMutualPairs, ...data } = parsed.data;
  await db.group.update({
    where: { id: groupId },
    data: {
      ...data,
      exchangeDate: exchangeDate ? new Date(exchangeDate) : null,
      // После жеребьёвки правило уже применено, менять его бессмысленно
      ...(group.status === "OPEN" ? { avoidMutualPairs } : {}),
      ...(exchangeDate && group.exchangeDate?.toISOString().slice(0, 10) !== exchangeDate
        ? { reminderSentAt: null, finalReminderSentAt: null }
        : {}),
    },
  });
  refreshGroup(groupId);
  return { ok: true };
}

export async function deleteGroup(groupId: string): Promise<void> {
  await requireOwner(groupId);
  await db.group.delete({ where: { id: groupId } });
  redirect("/groups");
}

export async function regenerateInvite(groupId: string): Promise<void> {
  await requireOwner(groupId);
  await db.group.update({ where: { id: groupId }, data: { inviteCode: newInviteCode() } });
  refreshGroup(groupId);
}

export async function joinGroup(inviteCode: string): Promise<void> {
  const user = await requireUserForAction();
  const group = await db.group.findUnique({
    where: { inviteCode },
    include: { owner: true },
  });
  if (!group) redirect("/groups");
  if (group.status !== "OPEN") redirect(`/join/${inviteCode}`);

  const existing = await getMembership(group.id, user.id);
  if (!existing) {
    await db.membership.create({ data: { groupId: group.id, userId: user.id } });
    await notifyUser(
      group.owner,
      `<b>${escapeHtml(displayName(user))}</b> присоединяется к группе «${escapeHtml(group.name)}».`,
      { text: "Открыть группу", url: appUrl(`/g/${group.id}`) },
    );
  }
  redirect(`/g/${group.id}`);
}

export async function leaveGroup(groupId: string): Promise<void> {
  const user = await requireUserForAction();
  const membership = await getMembership(groupId, user.id);
  if (!membership) redirect("/groups");
  if (membership.group.ownerId === user.id || membership.group.status !== "OPEN") {
    throw new Error("Нельзя покинуть группу");
  }
  await db.membership.delete({ where: { id: membership.id } });
  redirect("/groups");
}

export async function removeMember(groupId: string, membershipId: string): Promise<void> {
  const { user, group } = await requireOwner(groupId);
  if (group.status !== "OPEN") throw new Error("Сначала отмените жеребьёвку");
  await db.membership.deleteMany({
    where: { id: membershipId, groupId, userId: { not: user.id } },
  });
  refreshGroup(groupId);
}

export async function createExclusionSet(
  groupId: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { group } = await requireOwner(groupId);
  if (group.status !== "OPEN") return { error: "Ограничения меняются только до жеребьёвки" };

  const ids = formData.getAll("membershipId").filter((v): v is string => typeof v === "string");
  if (ids.length < 2) return { error: "Выберите хотя бы двух участников" };

  const valid = await db.membership.count({ where: { groupId, id: { in: ids } } });
  if (valid !== ids.length) return { error: "Участник не найден" };

  const name = formData.get("name");
  await db.exclusionSet.create({
    data: {
      groupId,
      name: typeof name === "string" && name.trim() ? name.trim().slice(0, 60) : null,
      members: { create: ids.map((membershipId) => ({ membershipId })) },
    },
  });
  refreshGroup(groupId);
  return { ok: true };
}

export async function deleteExclusionSet(groupId: string, setId: string): Promise<void> {
  const { group } = await requireOwner(groupId);
  if (group.status !== "OPEN") throw new Error("Ограничения меняются только до жеребьёвки");
  await db.exclusionSet.deleteMany({ where: { id: setId, groupId } });
  refreshGroup(groupId);
}

function drawErrorMessage(reason: DrawFailure, names: Map<string, string>, avoidMutual: boolean) {
  switch (reason.kind) {
    case "too_few":
      return `Для жеребьёвки нужно минимум ${reason.min} участника.`;
    case "no_candidates":
      return `У участника ${names.get(reason.participant)} не остаётся ни одного возможного подопечного. Проверьте ограничения.`;
    case "impossible":
      return avoidMutual
        ? "С текущими ограничениями распределить подарки нельзя. Уберите часть ограничений или разрешите взаимные пары."
        : "С текущими ограничениями распределить подарки нельзя. Уберите часть ограничений.";
  }
}

export async function runDraw(groupId: string): Promise<ActionState> {
  const { group } = await requireOwner(groupId);
  if (group.status !== "OPEN") return { error: "Жеребьёвка уже проведена" };

  const [memberships, sets] = await Promise.all([
    db.membership.findMany({ where: { groupId }, include: { user: true } }),
    db.exclusionSet.findMany({ where: { groupId }, include: { members: true } }),
  ]);
  const userByMembership = new Map(memberships.map((m) => [m.id, m.userId]));
  const users = new Map(memberships.map((m) => [m.userId, m.user]));

  const result = draw({
    participants: memberships.map((m) => m.userId),
    exclusionSets: sets.map((s) => s.members.map((m) => userByMembership.get(m.membershipId)!)),
    avoidMutualPairs: group.avoidMutualPairs,
  });
  if (!result.ok) {
    const names = new Map([...users].map(([id, u]) => [id, displayName(u)]));
    return { error: drawErrorMessage(result.reason, names, group.avoidMutualPairs) };
  }

  const updated = await db.$transaction(async (tx) => {
    const { count } = await tx.group.updateMany({
      where: { id: groupId, status: "OPEN" },
      data: { status: "DRAWN", drawnAt: new Date() },
    });
    if (count === 0) return false;
    await tx.assignment.deleteMany({ where: { groupId } });
    await tx.assignment.createMany({
      data: [...result.pairs].map(([giver, receiver]) => ({
        groupId,
        giverUserId: giver,
        receiverEnc: encrypt(receiver),
        receiverHash: receiverHash(groupId, receiver),
      })),
    });
    return true;
  });
  if (!updated) return { error: "Жеребьёвка уже проведена" };

  await Promise.allSettled(
    [...result.pairs].map(([giver, receiver]) =>
      notifyUser(
        users.get(giver)!,
        `Жеребьёвка в группе «${escapeHtml(group.name)}» проведена.\nВаш подопечный: <b>${escapeHtml(displayName(users.get(receiver)!))}</b>`,
        { text: "Посмотреть вишлист", url: appUrl(`/g/${groupId}`) },
      ),
    ),
  );
  refreshGroup(groupId);
  return { ok: true };
}

export async function cancelDraw(groupId: string): Promise<void> {
  const { group } = await requireOwner(groupId);
  if (group.status !== "DRAWN") return;

  await db.$transaction([
    db.assignment.deleteMany({ where: { groupId } }),
    db.group.update({
      where: { id: groupId },
      data: { status: "OPEN", drawnAt: null, reminderSentAt: null, finalReminderSentAt: null },
    }),
  ]);

  const members = await db.membership.findMany({ where: { groupId }, include: { user: true } });
  await notifyMany(
    members.map((m) => m.user),
    `Организатор отменил жеребьёвку в группе «${escapeHtml(group.name)}». Переписка удалена, скоро будет новая жеребьёвка.`,
  );
  refreshGroup(groupId);
}

export async function revealSantas(groupId: string): Promise<void> {
  const { group } = await requireOwner(groupId);
  if (group.status !== "DRAWN" || !group.revealEnabled) return;

  await db.group.update({
    where: { id: groupId },
    data: { status: "REVEALED", revealedAt: new Date() },
  });

  const members = await db.membership.findMany({ where: { groupId }, include: { user: true } });
  await notifyMany(
    members.map((m) => m.user),
    `В группе «${escapeHtml(group.name)}» раскрыли Тайных Сант. Узнайте, кто дарил вам подарок.`,
    { text: "Посмотреть", url: appUrl(`/g/${groupId}`) },
  );
  refreshGroup(groupId);
}

export async function markGiftReady(groupId: string, ready: boolean): Promise<void> {
  const user = await requireUserForAction();
  await setGiftReady(groupId, user.id, ready);
  refreshGroup(groupId);
}
