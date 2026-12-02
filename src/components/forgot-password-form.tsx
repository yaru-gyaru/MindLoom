"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export function ForgotPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    const email = new FormData(event.currentTarget).get("email");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "Не удалось отправить ссылку.");
      setMessage(data.message || "Проверьте электронную почту.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Сервис временно недоступен.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-4 py-10 text-[#e7efff]"><section className="w-full max-w-md rounded-3xl border border-[#344360] bg-[#10182c] p-7 shadow-2xl sm:p-9">
    <Link href="/login" className="text-sm font-semibold text-[#70e6ff]">← Вернуться ко входу</Link>
    <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-[#a99aff]">Восстановление доступа</p>
    <h1 className="mt-2 text-3xl font-extrabold text-white">Забыли пароль?</h1>
    <p className="mt-3 text-sm leading-6 text-slate-300">Укажите почту аккаунта — отправим ссылку для создания нового пароля.</p>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-semibold">Электронная почта<input name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-[#40516d] bg-[#0a1322] px-4 py-3 text-white outline-none focus:border-[#70e6ff]" /></label>
      {error && <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">{message}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-[#6651ac] px-4 py-3 font-bold text-white transition hover:bg-[#7863c2] disabled:opacity-60">{busy ? "Отправляем…" : "Отправить ссылку"}</button>
    </form>
  </section></main>;
}
