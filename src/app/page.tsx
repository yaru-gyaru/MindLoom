import Link from "next/link";
import { AppShell, HomeContentGrid } from "@/components/app-shell";
import { Icon } from "@/components/icons";
import { CompletedCourseReview, HomeCourseCards, HomeProgressOverview } from "@/components/home-course-cards";
import { HomeSiteCards } from "@/components/home-site-cards";

export default function Home() {
  return <AppShell active="home">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#655f83]">Среда для обучения</p><h1 className="mt-2 text-3xl font-bold tracking-[-0.045em] sm:text-4xl">Всё начинается с любопытства <span className="text-[#7770ed]">✦</span></h1><p className="mt-2 text-base leading-7 text-slate-600">Ваши идеи, карты и прогресс — в одной понятной картине.</p></div>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#10182c] px-4 py-2.5 text-sm font-medium text-slate-500 shadow-sm"><span className="size-2 rounded-full bg-emerald-400" /> Путь обучения открыт</div>
    </div>

    <section className="home-hero relative overflow-hidden rounded-[26px] bg-[#1d2348] px-7 py-8 text-white shadow-[0_20px_45px_rgba(22,29,69,0.12)] sm:px-10 sm:py-9">
      <div className="absolute -right-10 -top-28 size-[340px] rounded-full border border-white/10" /><div className="absolute -right-1 -top-15 size-[270px] rounded-full border border-white/10" /><div className="absolute right-8 top-6 size-[180px] rounded-full border border-white/10" />
      <div className="absolute right-18 top-24 hidden size-2 rounded-full bg-[#f2a882] shadow-[0_0_0_8px_rgba(242,168,130,0.13)] sm:block" /><div className="absolute right-55 top-12 hidden size-2 rounded-full bg-[#a69cff] shadow-[0_0_0_8px_rgba(166,156,255,0.13)] sm:block" />
      <div className="relative mx-auto max-w-3xl"><h2 className="mt-0 text-2xl font-semibold tracking-[-0.035em] sm:text-[32px]">Сложные темы становятся яснее,<br className="hidden sm:block" />когда видишь связи.</h2><p className="mt-4 max-w-2xl text-base leading-7 text-[#e0e3f5]">Продолжите обучение с темы, на которой остановились.</p><Link href="/roadmap" className="mt-6 inline-flex items-center gap-3 rounded-xl bg-[#8178ff] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(103,91,235,0.3)] transition-colors hover:bg-[#7166f4]">Открыть карту <Icon name="arrow" size={16} /></Link></div>
    </section>

    <HomeContentGrid>
      <div className="min-w-0 space-y-7">
        <section id="my-roadmaps"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-bold tracking-[-0.02em]">Продолжить обучение</h2><p className="mt-1 text-sm text-slate-500">Начатые и сохранённые курсы</p></div><Link href="/catalog" className="flex items-center gap-1 text-sm font-semibold text-[#695ff0]">Все курсы <Icon name="chevron" size={15} /></Link></div>
          <HomeCourseCards />
        </section>
        <HomeSiteCards />
        <CompletedCourseReview />
      </div>
      <HomeProgressOverview />
    </HomeContentGrid>
  </AppShell>;
}
