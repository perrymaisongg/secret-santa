import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { startSession } from "@/lib/session";
import { verifyTelegramLogin } from "@/lib/telegram";
import { appUrl, safeNextPath } from "@/lib/urls";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const data = verifyTelegramLogin(params);
  if (!data) {
    return NextResponse.redirect(appUrl("/login?error=telegram"));
  }

  const profile = {
    firstName: data.first_name,
    lastName: data.last_name ?? null,
    username: data.username ?? null,
    photoUrl: data.photo_url ?? null,
  };
  // Виджет запрашивает право писать пользователю (data-request-access="write")
  const user = await db.user.upsert({
    where: { telegramId: BigInt(data.id) },
    create: { telegramId: BigInt(data.id), canNotify: true, ...profile },
    update: { canNotify: true, ...profile },
  });

  await startSession(user.id);
  return NextResponse.redirect(appUrl(safeNextPath(params.get("next"))));
}
