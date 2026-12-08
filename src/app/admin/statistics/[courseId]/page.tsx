import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminLayout } from "@/components/admin-layout";
import { SortableTable, type SortableColumn } from "@/components/sortable-table";
import { defaultCourses } from "@/lib/roadmap-courses";
import { requireAdminPage } from "@/lib/server/admin-access";
import { ensureSchema, getSupabase } from "@/lib/server/db";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminStatisticsPage({ params, searchParams }: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ topic?: string | string[] }>;
}) {
  await requireAdminPage();
  const { courseId } = await params;
  const topicParam = (await searchParams).topic;
  if (!/^[a-z0-9_-]{1,80}$/i.test(courseId) || Array.isArray(topicParam) || topicParam && !/^[1-9]\d{0,3}$/.test(topicParam)) notFound();
  const topicNumber = topicParam ? Number(topicParam) : null;
  await ensureSchema();
  const db = getSupabase();
  const [contentResult, progressResult, usersResult] = await Promise.all([
    db.from("course_content").select("content").eq("id", courseId).maybeSingle(),
    db.from("user_progress").select("user_id, assignment_id, answer, completed_at, updated_at").like("assignment_id", `${courseId}:%`).order("updated_at", { ascending: false }).limit(10000),
    db.from("users").select("id, display_name, surname, email").limit(5000),
  ]);
  const failure = contentResult.error ?? progressResult.error ?? usersResult.error;
  if (failure) throw new Error(`Не удалось загрузить статистику курса: ${failure.message}`);

  const savedContent = contentResult.data?.content;
  const savedCourse = savedContent && typeof savedContent === "object" && !Array.isArray(savedContent) ? savedContent : null;
  const defaultCourse = defaultCourses[courseId as keyof typeof defaultCourses];
  const courseTitle = typeof savedCourse?.title === "string" ? savedCourse.title : defaultCourse?.title ?? courseId;
  const topics = Array.isArray(savedCourse?.topics) ? savedCourse.topics : defaultCourse?.topics ?? [];
  const topicTitle = topicNumber === null ? null : (() => {
    const topic = topics[topicNumber - 1];
    return topic && typeof topic === "object" && "title" in topic && typeof topic.title === "string" ? topic.title : `Тема ${topicNumber}`;
  })();

  const courseProgress = (progressResult.data ?? []).filter((row) => row.assignment_id.split(":")[0] === courseId && row.answer?.trim());
  const progress = topicNumber === null ? courseProgress : courseProgress.filter((row) => row.assignment_id === `${courseId}:${topicNumber}`);
  const learners = new Set(progress.map((row) => row.user_id)).size;
  const completed = progress.filter((row) => row.completed_at).length;
  const byUser = new Map((usersResult.data ?? []).map((user) => [user.id, user]));
  const rows = progress.map((row) => {
    const user = byUser.get(row.user_id);
    return {
      id: `${row.user_id}:${row.assignment_id}`,
      user_id: row.user_id,
      profile_href: `/admin/users/${row.user_id}`,
      user_name: user ? `${user.display_name}${user.surname ? ` ${user.surname}` : ""}` : "Аккаунт не найден",
      email: user?.email ?? "",
      assignment_id: row.assignment_id,
      answer: row.answer,
      completed: row.completed_at ? "Да" : "Нет",
      updated_at: dateTime.format(new Date(row.updated_at)),
      updated_at_sort: row.updated_at,
    };
  });
  const columns: SortableColumn[] = [
    { key: "user_id", label: "ID пользователя", style: "muted" },
    { key: "user_name", label: "Пользователь", style: "strong" },
    { key: "email", label: "Почта", style: "muted", filter: true },
    { key: "assignment_id", label: "Задание", style: "muted", filter: true },
    { key: "answer", label: "Ответ ученика", style: "answer" },
    { key: "completed", label: "Завершено", filter: true },
    { key: "updated_at", sortKey: "updated_at_sort", label: "Последнее изменение", style: "muted", dateFilter: true },
  ];
  const topicStats = new Map<number, { learners: Set<string>; saved: number; completed: number }>();
  for (const row of courseProgress) {
    const number = Number(row.assignment_id.split(":")[1]);
    if (!Number.isInteger(number) || number < 1) continue;
    const stats = topicStats.get(number) ?? { learners: new Set<string>(), saved: 0, completed: 0 };
    stats.learners.add(row.user_id);
    stats.saved++;
    if (row.completed_at) stats.completed++;
    topicStats.set(number, stats);
  }

  return <AdminLayout active="/admin"><header className="mb-6">
    <Link href={topicNumber === null ? "/admin" : `/admin/statistics/${encodeURIComponent(courseId)}`} className="text-sm font-semibold text-[#70e6ff] hover:text-white">← {topicNumber === null ? "К обзору" : "К статистике курса"}</Link>
    <p className="mt-5 text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">{topicNumber === null ? "Статистика курса" : "Статистика темы"}</p>
    <h1 className="mt-2 break-words text-4xl font-bold text-[#edf4ff]">{topicTitle ?? courseTitle}</h1>
    <p className="mt-2 text-[#a7b7d0]">{topicNumber === null ? `ID курса: ${courseId}` : `${courseTitle} · тема ${topicNumber}`}</p>
  </header>
    <section aria-label="Показатели" className="grid gap-4 sm:grid-cols-3">{([
      ["Ученики", learners, "text-[#70e6ff]"],
      ["Сохранённые ответы", progress.length, "text-[#b8a7ff]"],
      ["Завершённые задания", completed, "text-[#69ddb0]"],
    ] as const).map(([label, value, color]) => <article key={label} className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611]"><p className="text-sm text-[#a7b7d0]">{label}</p><p className={`mt-3 text-3xl font-bold ${color}`}>{value}</p></article>)}</section>
    {topicNumber === null && <section className="mt-6 overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Темы курса</h2></div><div className="divide-y divide-[#263550]">{[...topicStats.entries()].sort(([a], [b]) => a - b).map(([number, stats]) => {
      const topic = topics[number - 1];
      const title = topic && typeof topic === "object" && "title" in topic && typeof topic.title === "string" ? topic.title : `Тема ${number}`;
      return <Link key={number} href={`/admin/statistics/${encodeURIComponent(courseId)}?topic=${number}`} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#17223b] focus-visible:bg-[#17223b] focus-visible:outline-2 focus-visible:outline-[#70e6ff]"><div><p className="font-semibold text-[#edf4ff]">{title}</p><p className="mt-1 text-xs text-[#8091aa]">{stats.learners.size} учен. · {stats.completed} заданий завершено</p></div><span className="text-sm font-bold text-[#b8a7ff]">{stats.saved} →</span></Link>;
    })}{topicStats.size === 0 && <p className="p-5 text-sm text-[#a7b7d0]">Ответов по темам пока нет.</p>}</div></section>}
    <section className="mt-6 overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Ответы учеников</h2></div>{rows.length ? <SortableTable rows={rows} columns={columns} rowKey="id" minWidth="min-w-[1200px]" /> : <p className="p-5 text-sm text-[#a7b7d0]">Сохранённых ответов пока нет.</p>}</section>
  </AdminLayout>;
}
