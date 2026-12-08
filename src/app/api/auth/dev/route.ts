import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { isDevLoginEnabled } from "@/lib/dev-login";
import { startSession } from "@/lib/session";
import { appUrl, safeNextPath } from "@/lib/urls";

/** Тестовые пользователи получают отрицательный telegramId, чтобы не пересечься с настоящими */
function fakeTelegramId(name: string): bigint {
  const digest = createHash("sha256").update(name.toLowerCase()).digest();
  return -BigInt(digest.readUInt32BE(0) + 1);
}

export async function GET(request: NextRequest) {
  if (!isDevLoginEnabled()) {
    return new NextResponse("Not found", { status: 404 });
  }

  const params = request.nextUrl.searchParams;
  const name = params.get("name")?.trim();
  if (!name) return NextResponse.redirect(appUrl("/login"));

  const telegramId = fakeTelegramId(name);
  const user = await db.user.upsert({
    where: { telegramId },
    create: { telegramId, firstName: name },
    update: {},
  });

  await startSession(user.id);
  return NextResponse.redirect(appUrl(safeNextPath(params.get("next"))));
}
