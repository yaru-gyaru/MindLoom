"use client";

import { useState, type InputHTMLAttributes } from "react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export function PasswordInput({ className = "", ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return <span className="relative block">
    <input {...props} type={visible ? "text" : "password"} className={`${className} pr-14`} />
    <button type="button" aria-label={visible ? "Скрыть пароль" : "Показать пароль"} aria-pressed={visible} onClick={() => setVisible((current) => !current)} className="absolute right-3 top-[calc(50%+4px)] -translate-y-1/2 rounded-md p-2 text-slate-400 transition hover:bg-white/5 hover:text-[#70e6ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e6ff]">
      {visible
        ? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.8"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.5 9.5 6-.4.8-1.6 2.5-3.4 3.9M6.2 6.3C3.8 7.8 2.6 10 2.5 11c.8 1.5 4.3 6 9.5 6 1 0 2-.2 2.9-.5"/></svg>
        : <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.8"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.5"/></svg>}
    </button>
  </span>;
}
