"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/password-input";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !token) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== form.get("confirmPassword")) {
      setError("Пароли не совпадают.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "Не удалось изменить пароль.");
      setMessage(data.message || "Пароль изменён.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Сервис временно недоступен.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-4 py-10 text-[#e7efff]"><section className="w-full max-w-md rounded-3xl border border-[#344360] bg-[#10182c] p-7 shadow-2xl sm:p-9">
    <Link href="/login" className="text-sm font-semibold text-[#70e6ff]">← Ко входу</Link>
    <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-[#a99aff]">Восстановление доступа</p>
    <h1 className="mt-2 text-3xl font-extrabold text-white">Новый пароль</h1>
    {!token ? <p role="alert" className="mt-5 rounded-xl border border-rose-400/40 bg-rose-950/40 p-3 text-sm text-rose-200">В ссылке нет кода сброса. Запросите новую ссылку.</p> : message ? <div className="mt-5 space-y-4"><p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">{message}</p><Link href="/login" className="inline-flex rounded-xl bg-[#6651ac] px-5 py-3 font-bold text-white">Перейти ко входу</Link></div> : <>
      <p className="mt-3 text-sm leading-6 text-slate-300">Придумайте пароль длиной не менее 8 символов.</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <label className="block text-sm font-semibold">Новый пароль<PasswordInput name="password" required minLength={8} maxLength={72} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[#40516d] bg-[#0a1322] px-4 py-3 text-white outline-none focus:border-[#70e6ff]" /></label>
        <label className="block text-sm font-semibold">Повторите пароль<PasswordInput name="confirmPassword" required minLength={8} maxLength={72} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[#40516d] bg-[#0a1322] px-4 py-3 text-white outline-none focus:border-[#70e6ff]" /></label>
        {error && <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#6651ac] px-4 py-3 font-bold text-white transition hover:bg-[#7863c2] disabled:opacity-60">{busy ? "Сохраняем…" : "Сохранить новый пароль"}</button>
      </form>
    </>}
  </section></main>;
}
