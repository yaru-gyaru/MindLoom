"use client";

import Link from "next/link";
import "./overview.css";
import { AppShell, HomeContentGrid, useAuthRole } from "@/components/app-shell";
import { Icon } from "@/components/icons";
import { CompletedCourseReview, HomeCourseCards, HomeProgressOverview } from "@/components/home-course-cards";

export default function Home() {
  const isGuest = useAuthRole() === "guest";
  return <AppShell active="home">
    <section className="home-hero relative overflow-hidden rounded-[26px] bg-[#1d2348] px-7 py-8 text-white shadow-[0_20px_45px_rgba(22,29,69,0.12)] sm:px-10 sm:py-9">
      <div className="relative mx-auto max-w-3xl"><h1 className="mt-0 text-2xl font-semibold tracking-[-0.035em] sm:text-[32px]">Сложные темы<br />становятся яснее,<br className="hidden sm:block" />когда видишь связи.</h1><p className="mt-4 max-w-2xl text-base leading-7 text-[#e0e3f5]">{isGuest ? "Выберите интересный курс и познакомьтесь с картой знаний." : "Продолжите обучение с темы, на которой остановились."}</p><Link href={isGuest ? "/catalog" : "/roadmap"} className="mt-6 inline-flex items-center gap-3 rounded-xl bg-[#8178ff] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(103,91,235,0.3)] transition-colors hover:bg-[#7166f4]">{isGuest ? "Выбрать курс" : "Открыть карту"} <Icon name="arrow" size={16} /></Link><p className="platform-orientation">Курсы · Темы · Карта связей и практика</p></div>
      <div className="knowledge-mini" aria-label="Пример карты знаний">
        <svg viewBox="0 0 400 260" aria-hidden="true"><path d="M70 55L200 130L330 55M70 205L200 130L330 205" /></svg>
        {[
          ["Основы", "/catalog", "node-a"], ["Алгоритмы", "/roadmap/c", "node-b"],
          ["Карта знаний", "/roadmap", "node-center"], ["Практика", "/roadmap/python-backend", "node-c"],
          ["Проект", "/roadmap/system", "node-d"],
        ].map(([label, href, position]) => <Link key={label} href={href} className={position}>{label}</Link>)}
      </div>
    </section>

    <HomeContentGrid>
      <div className="min-w-0 space-y-7">
        <section id="my-roadmaps"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-bold tracking-[-0.02em]">{isGuest ? "С чего начать" : "Продолжить обучение"}</h2><p className="mt-1 text-sm text-slate-500">{isGuest ? "Откройте курс, чтобы посмотреть его карту" : "Начатые и сохранённые курсы"}</p></div><Link href="/catalog" className="flex items-center gap-1 text-sm font-semibold text-[#695ff0]">Все курсы <Icon name="chevron" size={15} /></Link><p className="platform-orientation">Курсы · Темы · Карта связей и практика</p></div>
          <HomeCourseCards />
          <div className="knowledge-mini" aria-label="Пример карты знаний">
        <svg viewBox="0 0 400 260" aria-hidden="true"><path d="M70 55L200 130L330 55M70 205L200 130L330 205" /></svg>
        {[
          ["Основы", "/catalog", "node-a"], ["Алгоритмы", "/roadmap/c", "node-b"],
          ["Карта знаний", "/roadmap", "node-center"], ["Практика", "/roadmap/python-backend", "node-c"],
          ["Проект", "/roadmap/system", "node-d"],
        ].map(([label, href, position]) => <Link key={label} href={href} className={position}>{label}</Link>)}
      </div>
    </section>
        <section className="learning-steps" aria-labelledby="learning-steps-title">
          <h2 id="learning-steps-title">Как устроено обучение</h2>
          <ol>
            <li><span>01</span><h3>Выберите направление</h3><p>Найдите курс в каталоге и познакомьтесь с темами.</p></li>
            <li><span>02</span><h3>Следуйте карте</h3><p>Изучайте связанные темы и закрепляйте знания на практике.</p></li>
            <li><span>03</span><h3>Проверьте результат</h3><p>Завершайте задания и повторяйте изученное в тестах.</p></li>
          </ol>
        </section>
        <CompletedCourseReview />
      </div>
      <HomeProgressOverview />
    </HomeContentGrid>
  </AppShell>;
}
