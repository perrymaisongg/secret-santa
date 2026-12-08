"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function GroupTabs({ groupId, isOwner }: { groupId: string; isOwner: boolean }) {
  const pathname = usePathname();
  const base = `/g/${groupId}`;
  const tabs = [
    { href: base, label: "Обзор" },
    { href: `${base}/wishlist`, label: "Мой вишлист" },
    ...(isOwner ? [{ href: `${base}/settings`, label: "Настройки" }] : []),
  ];

  return (
    <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 text-sm">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 transition ${
              active ? "bg-accent text-white" : "text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
