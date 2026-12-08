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
  const current = sections.find((item) => item.href === active) ?? sections[0];
  return <AppShell active="admin"><div className="admin-workspace mx-auto max-w-[1600px]">
    <div className="admin-breadcrumb mb-5 flex flex-wrap items-center gap-2">
      <nav aria-label="Хлебные крошки" className="flex min-w-0 items-center gap-2 text-sm">
        <Link href="/admin" className="text-[#9aabc1] hover:text-[#71dfdb]">Админ-панель</Link>
        {active !== "/admin" && <><span aria-hidden="true" className="text-[#52637a]">/</span><span aria-current="page" className="truncate font-semibold text-[#edf4ff]">{current.label}</span></>}
      </nav>
    </div>
    <nav aria-label="Разделы админ-панели" className="admin-section-nav mb-8 flex gap-1 overflow-x-auto border-b border-[#2a3b52] pb-2">
      {sections.map((item) => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className="admin-subnav-link">{item.label}</Link>)}
    </nav>
    <main className="min-w-0">{children}</main>
  </div></AppShell>;
}
