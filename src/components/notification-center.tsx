"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";

type Notification = { id: string; type: string; title: string; message: string; href: string | null; created_at: string; read_at: string | null };

export function NotificationCenter({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!enabled) return;
    try {
      const response = await fetch("/api/notifications", { cache: "no-store", credentials: "same-origin" });
      const data = await response.json() as { notifications?: Notification[]; unreadCount?: number; error?: string };
      if (!response.ok) throw new Error(data.error || "Не удалось загрузить уведомления.");
      setItems(data.notifications ?? []);
      setUnread(data.unreadCount ?? 0);
      setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось загрузить уведомления."); }
  }, [enabled]);
  useEffect(() => { void load(); }, [load]);
  async function markRead(id?: string) {
    const response = await fetch("/api/notifications", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { id } : { markAll: true }) });
    if (!response.ok) { setError("Не удалось обновить уведомления."); return; }
    const now = new Date().toISOString();
    setItems((previous) => previous.map((item) => !id || item.id === id ? { ...item, read_at: now } : item));
    setUnread((previous) => id ? Math.max(0, previous - (items.some((item) => item.id === id && !item.read_at) ? 1 : 0)) : 0);
  }
  if (!enabled) return null;
  return <div className="relative">
    <button type="button" onClick={() => { setOpen((previous) => !previous); if (!open) void load(); }} aria-label={`Уведомления${unread ? `: ${unread} непрочитанных` : ""}`} aria-expanded={open} className="relative flex size-10 items-center justify-center rounded-xl text-[#a7b7d0] hover:bg-[#17223b] hover:text-[#70e6ff]"><Icon name="bell" size={19} />{unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-[#f47b7b] px-1 text-[10px] font-bold leading-4 text-white">{unread > 9 ? "9+" : unread}</span>}</button>
    {open && <section className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#394967] bg-[#10182c] text-[#edf4ff] shadow-[0_18px_50px_rgba(0,0,0,.55)]" aria-label="Центр уведомлений">
      <div className="flex items-center justify-between border-b border-[#344360] px-4 py-3"><h2 className="font-bold">Уведомления</h2>{unread > 0 && <button type="button" onClick={() => void markRead()} className="text-xs font-semibold text-[#70e6ff] hover:underline">Прочитать все</button>}</div>
      {error ? <p role="status" className="p-4 text-sm text-[#ffb4c2]">{error}</p> : items.length === 0 ? <p className="p-5 text-sm text-[#a7b7d0]">Пока нет уведомлений.</p> : <ul className="max-h-[min(60vh,28rem)] overflow-y-auto">{items.map((item) => <li key={item.id} className={`border-b border-[#344360] last:border-0 ${item.read_at ? "" : "bg-[#17223b]"}`}>
        <div className="flex items-start gap-3 px-4 py-3"><span className={`mt-1 size-2 shrink-0 rounded-full ${item.read_at ? "bg-transparent" : "bg-[#70e6ff]"}`} />
          <div className="min-w-0 flex-1"><p className="text-sm font-bold">{item.title}</p><p className="mt-1 text-sm leading-5 text-[#a7b7d0]">{item.message}</p><time className="mt-2 block text-xs text-[#8293ad]" dateTime={item.created_at}>{new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))}</time>
            <div className="mt-2 flex gap-4">{item.href && <Link href={item.href} onClick={() => { if (!item.read_at) void markRead(item.id); setOpen(false); }} className="text-xs font-bold text-[#70e6ff]">Открыть</Link>}{!item.read_at && <button type="button" onClick={() => void markRead(item.id)} className="text-xs font-semibold text-[#a7b7d0]">Прочитано</button>}</div>
          </div></div>
      </li>)}</ul>}
    </section>}
  </div>;
}
