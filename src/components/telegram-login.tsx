"use client";

import { useEffect, useRef } from "react";

export function TelegramLogin({ botUsername, authUrl }: { botUsername: string; authUrl: string }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.dataset.telegramLogin = botUsername;
    script.dataset.size = "large";
    script.dataset.radius = "12";
    script.dataset.authUrl = authUrl;
    script.dataset.requestAccess = "write";
    el.replaceChildren(script);
    return () => el.replaceChildren();
  }, [botUsername, authUrl]);

  return <div ref={container} className="flex min-h-12 justify-center" />;
}
