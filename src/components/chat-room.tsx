"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ChatSide } from "@/lib/assignments";
import { MAX_MESSAGE_LENGTH, type ChatMessage } from "@/lib/chat-shared";

type Props = {
  groupId: string;
  side: ChatSide;
  title: string;
  hint: string;
  initialMessages: ChatMessage[];
};

type Status = "connecting" | "online" | "offline";

const timeFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function ChatRoom({ groupId, side, title, hint, initialMessages }: Props) {
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const iAmSanta = side === "recipient";

  useEffect(() => {
    const socket = io({ transports: ["websocket", "polling"] });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join", { groupId, side }, (res: { ok: boolean }) => {
        setStatus(res.ok ? "online" : "offline");
      });
    });
    socket.on("disconnect", () => setStatus("connecting"));
    socket.on("connect_error", () => setStatus("offline"));
    socket.on("message", (message: ChatMessage) => {
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      if (message.fromSanta !== iAmSanta) socket.emit("read", { groupId, side });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [groupId, side, iAmSanta]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  function send() {
    const value = text.trim();
    const socket = socketRef.current;
    if (!value || !socket) return;
    setError(null);
    socket.timeout(10_000).emit("send", { groupId, side, text: value }, (err: Error | null, res?: { ok: boolean }) => {
      if (err || !res?.ok) setError("Не удалось отправить сообщение. Попробуйте ещё раз.");
    });
    setText("");
  }

  return (
    <div className="card flex h-[calc(100dvh-11rem)] min-h-96 flex-col p-0">
      <div className="border-b border-border px-5 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-medium">{title}</p>
          <span className={`text-xs ${status === "online" ? "text-pine" : "text-muted"}`}>
            {status === "online" ? "подключено" : status === "connecting" ? "подключение…" : "нет связи"}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted">{hint}</p>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-muted">Сообщений пока нет. Напишите первым.</p>
        )}
        {messages.map((m) => {
          const mine = m.fromSanta === iAmSanta;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine ? "rounded-br-sm bg-accent text-white" : "rounded-bl-sm bg-background"
                }`}
              >
                <p className="break-words whitespace-pre-wrap">{m.text}</p>
                <p className={`mt-1 text-right text-[10px] ${mine ? "text-white/70" : "text-muted"}`}>
                  {timeFormat.format(new Date(m.createdAt))}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form
        className="border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {error && <p className="mb-2 text-xs text-accent">{error}</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Сообщение"
            className="input max-h-32 resize-none"
          />
          <button className="btn-primary" disabled={status !== "online" || !text.trim()}>
            Отправить
          </button>
        </div>
      </form>
    </div>
  );
}
