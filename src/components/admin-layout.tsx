"use client";

import Link from "next/link";
import { AppShell } from "@/components/app-shell";

const sections = [
  { href: "/admin", label: "Обзор" },
  { href: "/admin/courses", label: "Редактор курсов" },
  { href: "/admin/users", label: "Пользователи" },
  { href: "/admin/activity", label: "Ответы и прогресс" },
  { href: "/admin/course-history", label: "История курсов" },
];

export function AdminLayout({ active, children }: { active: string; children: React.ReactNode }) {
  return <AppShell active="admin"><div className="mx-auto max-w-[1600px] lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-7">
    <aside className="mb-6 h-fit rounded-2xl border border-[#263550] bg-[#090e1a] p-3 lg:sticky lg:top-5 lg:mb-0">
      <p className="px-3 pb-3 pt-2 text-xs font-bold uppercase tracking-[0.16em] text-[#71819a]">Управление</p>
      <nav aria-label="Разделы админ-панели" className="flex gap-2 overflow-x-auto lg:flex-col">
        {sections.map((item) => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className={`shrink-0 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${active === item.href ? "border border-[#32d9eb] bg-[#17223b] text-[#75e8ff] shadow-[3px_3px_0_#5147d7]" : "text-[#a7b7d0] hover:bg-[#17223b] hover:text-white"}`}>{item.label}</Link>)}
      </nav>
    </aside>
    <main className="min-w-0">{children}</main>
  </div></AppShell>;
}
