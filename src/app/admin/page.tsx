import { AdminLayout } from "@/components/admin-layout";
import { ensureLearningAnalyticsSchema, ensureSchema, getSupabase } from "@/lib/server/db";
import { requireAdminPage } from "@/lib/server/admin-access";
import { defaultCourses } from "@/lib/roadmap-courses";

const weekLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function AdminPage() {
  await requireAdminPage();
  await ensureSchema();
  const db = getSupabase();
  const [users, today, answers, savedCourses] = await Promise.all([
    db.from("users").select("id", { count: "exact", head: true }),
    db.from("users").select("id", { count: "exact", head: true }).gte("created_at", new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
    db.from("user_progress").select("assignment_id", { count: "exact", head: true }).neq("answer", ""),
    db.from("course_content").select("id, content").limit(5000),
  ]);
  const failure = users.error ?? today.error ?? answers.error;
  if (failure) throw new Error(`Не удалось загрузить статистику админ-панели: ${failure.message}`);

  let analyticsError = "";
  let overview: { active_learners_7d: number; active_learners_30d: number; saved_answers: number; completed_answers: number; completion_rate: number } | null = null;
  let weekly: { week_start: string; registrations: number }[] = [];
  let courseActivity: { course_id: string; learners: number; saved_answers: number; completed_answers: number }[] = [];
  let topicActivity: { course_id: string; topic_number: number; learners: number; saved_answers: number; completed_answers: number }[] = [];
  try {
    await ensureLearningAnalyticsSchema();
    const [overviewResult, weeklyResult, courseResult, topicResult] = await Promise.all([
      db.from("admin_learning_overview").select("active_learners_7d, active_learners_30d, saved_answers, completed_answers, completion_rate").limit(1).single(),
      db.from("admin_weekly_registrations").select("week_start, registrations").order("week_start", { ascending: true }),
      db.from("admin_course_activity").select("course_id, learners, saved_answers, completed_answers").order("learners", { ascending: false }).limit(500),
      db.from("admin_topic_activity").select("course_id, topic_number, learners, saved_answers, completed_answers").order("learners", { ascending: false }).limit(500),
    ]);
    const analyticsFailure = overviewResult.error ?? weeklyResult.error ?? courseResult.error ?? topicResult.error;
    if (analyticsFailure) throw analyticsFailure;
    overview = overviewResult.data;
    weekly = weeklyResult.data ?? [];
    courseActivity = courseResult.data ?? [];
    topicActivity = topicResult.data ?? [];
  } catch {
    analyticsError = "Для новых метрик выполните supabase/learning-analytics.sql в SQL Editor Supabase.";
  }

  const courseInfo = new Map(Object.entries(defaultCourses).map(([id, course]) => [id, { title: course.title, topics: course.topics.map((topic) => topic.title) }]));
  const topicCounts = new Map(Object.entries(defaultCourses).map(([id, course]) => [id, course.topics.length]));
  if (!savedCourses.error) {
    for (const course of savedCourses.data ?? []) {
      const content = course.content as { title?: unknown; topics?: unknown };
      if (Array.isArray(content.topics)) {
        topicCounts.set(course.id, content.topics.length);
        courseInfo.set(course.id, { title: typeof content.title === "string" ? content.title : course.id, topics: content.topics.map((topic, index) => topic && typeof topic === "object" && "title" in topic && typeof topic.title === "string" ? topic.title : `Тема ${index + 1}`) });
      }
    }
  }
  const customCourses = [...topicCounts.keys()].filter((id) => !(id in defaultCourses)).length;
  const totalTopics = [...topicCounts.values()].reduce((total, count) => total + count, 0);
  const metrics = [
    ["Курсы в каталоге", topicCounts.size, `Добавлено вручную: ${customCourses}`, "text-[#70e6ff]"],
    ["Темы в программах", totalTopics, "Всего по всем курсам", "text-[#b8a7ff]"],
    ["Пользователи", users.count ?? 0, `Новых сегодня: ${today.count ?? 0}`, "text-[#69ddb0]"],
    ["Ответы на практику", answers.count ?? 0, "Сохранены в базе", "text-[#ffd36d]"],
    ["Активные ученики · 7 дней", overview?.active_learners_7d ?? "—", "Сохраняли ответы за неделю", "text-[#70e6ff]"],
    ["Активные ученики · 30 дней", overview?.active_learners_30d ?? "—", "Сохраняли ответы за месяц", "text-[#69ddb0]"],
    ["Доля выполненных заданий", overview ? `${overview.completion_rate}%` : "—", overview ? `${overview.completed_answers} из ${overview.saved_answers} ответов завершены` : "Данные аналитики не подключены", "text-[#b8a7ff]"],
  ];
  const maxRegistrations = Math.max(1, ...weekly.map((item) => item.registrations));
  const topCourses = courseActivity.slice(0, 5);
  const topTopics = topicActivity.slice(0, 8);

  return <AdminLayout active="/admin"><header className="mb-7"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Управление платформой</p><h1 className="mt-2 text-4xl font-bold text-[#edf4ff]">Админ-панель</h1><p className="mt-2 text-[#a7b7d0]">Сводка по каталогу, регистрации и учебной активности.</p></header>
    <section aria-label="Статистика админ-панели" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value, detail, color]) => <article key={String(label)} className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611]"><p className="text-sm font-medium text-[#a7b7d0]">{label}</p><p className={`mt-3 break-words text-3xl font-bold ${color}`}>{value}</p><p className="mt-2 text-xs text-[#8091aa]">{detail}</p></article>)}</section>

    {analyticsError ? <p role="status" className="mt-6 rounded-xl border border-amber-400/30 bg-amber-950/30 p-4 text-sm text-amber-200">{analyticsError}</p> : <>
      <section className="mt-7 rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611] sm:p-6" aria-labelledby="registrations-title">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="registrations-title" className="text-xl font-semibold text-[#edf4ff]">Новые регистрации по неделям</h2><p className="mt-1 text-sm text-[#a7b7d0]">Последние 12 недель</p></div><span className="text-sm font-semibold text-[#70e6ff]">Всего за период: {weekly.reduce((sum, item) => sum + item.registrations, 0)}</span></div>
        <div className="mt-6 grid h-44 grid-cols-6 items-end gap-2 sm:grid-cols-12 sm:gap-3">{weekly.map((item) => <div key={item.week_start} className="flex h-full min-w-0 flex-col items-center justify-end gap-2"><span className="text-[10px] font-semibold text-[#a7b7d0] sm:text-xs">{item.registrations}</span><div title={`${weekLabel.format(new Date(item.week_start))}: ${item.registrations} регистраций`} className="w-full max-w-10 rounded-t-md bg-gradient-to-t from-[#5147d7] to-[#32d9eb]" style={{ height: `${Math.max(5, item.registrations / maxRegistrations * 100)}%` }} /><span className="truncate text-[9px] text-[#8091aa] sm:text-[11px]">{weekLabel.format(new Date(item.week_start))}</span></div>)}</div>
      </section>

      <div className="mt-7 grid gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Самые изучаемые курсы</h2><p className="mt-1 text-sm text-[#a7b7d0]">По ученикам с сохранёнными ответами</p></div>{topCourses.length ? <div className="divide-y divide-[#263550]">{topCourses.map((item) => <div key={item.course_id} className="flex items-center justify-between gap-4 px-5 py-4"><div className="min-w-0"><p className="truncate font-semibold text-[#edf4ff]">{courseInfo.get(item.course_id)?.title ?? item.course_id}</p><p className="mt-1 text-xs text-[#8091aa]">{item.learners} учен. · {item.completed_answers} заданий выполнено</p></div><span className="shrink-0 text-sm font-bold text-[#70e6ff]">{item.saved_answers}</span></div>)}</div> : <p className="p-5 text-sm text-[#8091aa]">Сохранённых ответов пока нет.</p>}</section>
        <section className="overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Самые изучаемые темы</h2><p className="mt-1 text-sm text-[#a7b7d0]">Число учеников и сохранённых ответов</p></div>{topTopics.length ? <div className="divide-y divide-[#263550]">{topTopics.map((item) => { const course = courseInfo.get(item.course_id); const title = course?.topics[item.topic_number - 1] ?? `Тема ${item.topic_number}`; return <div key={`${item.course_id}:${item.topic_number}`} className="flex items-center justify-between gap-4 px-5 py-3.5"><div className="min-w-0"><p className="truncate font-semibold text-[#edf4ff]">{title}</p><p className="mt-1 truncate text-xs text-[#8091aa]">{course?.title ?? item.course_id} · {item.learners} учен.</p></div><span className="shrink-0 text-sm font-bold text-[#b8a7ff]">{item.saved_answers}</span></div>; })}</div> : <p className="p-5 text-sm text-[#8091aa]">Данных по темам пока нет.</p>}</section>
      </div>
    </>}

  </AdminLayout>;
}
