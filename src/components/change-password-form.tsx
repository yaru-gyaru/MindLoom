"use client";

import { useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/password-input";

const inputClass = "mt-2 w-full rounded-xl border border-[#344360] bg-[#0a1322] px-4 py-3 text-[#edf4ff] outline-none focus:border-[#70e6ff] focus:ring-2 focus:ring-[#70e6ff]/15";

export function ChangePasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== form.get("confirmPassword")) {
      setError("Новый пароль и его подтверждение не совпадают.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "Не удалось изменить пароль.");
      formElement.reset();
      setMessage(data.message || "Пароль успешно изменён.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Сервис временно недоступен.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-6 rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611] sm:p-8">
    <div><h2 className="text-xl font-semibold text-[#edf4ff]">Смена пароля</h2><p className="mt-1 text-sm text-[#a7b7d0]">Для подтверждения введи текущий пароль. Новый пароль должен содержать не менее 8 символов.</p></div>
    <form onSubmit={submit} className="mt-5 grid gap-5 sm:grid-cols-2">
      <label className="block text-sm font-semibold text-[#dce7f8] sm:col-span-2">Текущий пароль<PasswordInput name="currentPassword" required autoComplete="current-password" className={inputClass} /></label>
      <label className="block text-sm font-semibold text-[#dce7f8]">Новый пароль<PasswordInput name="newPassword" required minLength={8} maxLength={72} autoComplete="new-password" className={inputClass} /></label>
      <label className="block text-sm font-semibold text-[#dce7f8]">Повторите новый пароль<PasswordInput name="confirmPassword" required minLength={8} maxLength={72} autoComplete="new-password" className={inputClass} /></label>
      {error && <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-950/40 p-3 text-sm text-rose-200 sm:col-span-2">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-3 text-sm text-emerald-200 sm:col-span-2">{message}</p>}
      <div className="sm:col-span-2"><button type="submit" disabled={busy} className="rounded-xl border border-[#8e79d2] bg-[#6651ac] px-6 py-3 font-bold text-white shadow-[0_4px_0_#382d62] transition hover:bg-[#7863c2] disabled:cursor-wait disabled:opacity-60">{busy ? "Сохраняем…" : "Изменить пароль"}</button></div>
    </form>
  </section>;
}
