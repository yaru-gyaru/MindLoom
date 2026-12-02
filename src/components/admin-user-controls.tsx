"use client";

import { useState } from "react";

type UserState = { role: "user" | "admin"; is_banned: boolean };

export function AdminUserControls({ userId, initialState }: { userId: string; initialState: UserState }) {
  const [state, setState] = useState(initialState);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function update(change: { role: "user" | "admin" } | { isBanned: boolean }) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(change),
      });
      const data = await response.json() as { user?: UserState; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error || "Не удалось обновить аккаунт.");
      setState(data.user);
      setMessage("Изменения сохранены.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось обновить аккаунт.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611] sm:p-7">
    <div><h2 className="text-xl font-semibold text-[#edf4ff]">Управление аккаунтом</h2><p className="mt-1 text-sm text-[#a7b7d0]">Изменения применяются к входу этого пользователя.</p></div>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <span className="rounded-full border border-[#344360] bg-[#17223b] px-3 py-2 text-sm text-[#dbe5f5]">Роль: {state.role === "admin" ? "Администратор" : "Пользователь"}</span>
      <button type="button" disabled={busy} onClick={() => void update({ role: state.role === "admin" ? "user" : "admin" })} className="rounded-xl border border-[#8e79d2] bg-[#6651ac] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7863c2] disabled:opacity-60">
        {state.role === "admin" ? "Сделать пользователем" : "Назначить администратором"}
      </button>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <span className={`rounded-full px-3 py-2 text-sm font-semibold ${state.is_banned ? "bg-rose-950/60 text-rose-200" : "bg-emerald-950/50 text-emerald-200"}`}>{state.is_banned ? "Аккаунт заблокирован" : "Аккаунт активен"}</span>
      <button type="button" disabled={busy} onClick={() => void update({ isBanned: !state.is_banned })} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${state.is_banned ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-100 hover:bg-emerald-900/50" : "border-rose-400/40 bg-rose-950/40 text-rose-100 hover:bg-rose-900/50"}`}>
        {state.is_banned ? "Разблокировать аккаунт" : "Заблокировать аккаунт"}
      </button>
    </div>
    {error && <p role="alert" className="mt-5 rounded-xl border border-rose-400/40 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p>}
    {message && <p role="status" className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">{message}</p>}
  </section>;
}
