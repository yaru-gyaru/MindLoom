"use client";

import Link from "next/link";
import { AppShell } from "@/components/app-shell";

const sections = [
  { href: "/admin", label: "Обзор" },
  { href: "/admin/courses", label: "Редактор курсов" },
  { href: "/admin/users", label: "Пользователи" },
  { href: "/admin/activity", label: "Ответы и прогресс" },
  { href: "/admin/course-history", label: "История курсов" },
  { href: "/admin/sites", label: "Страницы сайта" },
];

export function AdminLayout({ active, children }: { active: string; children: React.ReactNode }) {
  const current = sections.find((item) => item.href === active) ?? sections[0];
  return <AppShell active="admin"><div className="admin-workspace mx-auto max-w-[1600px]">
    <div className="admin-breadcrumb mb-5 flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Хлебные крошки" className="flex min-w-0 items-center gap-2 text-sm">
        <Link href="/admin" className="text-[#9aabc1] hover:text-[#71dfdb]">Админ-панель</Link>
        {active !== "/admin" && <><span aria-hidden="true" className="text-[#52637a]">/</span><span aria-current="page" className="truncate font-semibold text-[#edf4ff]">{current.label}</span></>}
      </nav>
      {active !== "/admin" && <Link href="/admin" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#9aabc1] hover:bg-[#172437] hover:text-[#71dfdb]">← К обзору</Link>}
    </div>
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-7">
      <aside className="admin-section-nav mb-6 h-fit rounded-2xl border border-[#2a3b52] bg-[#111b2a]/90 p-3 lg:sticky lg:top-28 lg:mb-0">
        <p className="px-3 pb-3 pt-2 text-xs font-bold uppercase tracking-[0.12em] text-[#8294aa]">Управление</p>
        <nav aria-label="Разделы админ-панели" className="flex gap-1.5 overflow-x-auto lg:flex-col">
          {sections.map((item) => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className="admin-subnav-link">{item.label}</Link>)}
        </nav>
      </aside>
      <main className="min-w-0">{children}</main>
    </div>
  </div></AppShell>;
}
