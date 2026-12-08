export function appUrl(path = "/"): string {
  return new URL(path, process.env.APP_URL ?? "http://localhost:3000").toString();
}

/** Разрешаем возвращаться только на свои страницы, чтобы не было открытого редиректа */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/groups";
  }
  return next;
}
