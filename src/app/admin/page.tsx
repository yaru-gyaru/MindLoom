import Link from "next/link";
import { AdminLayout } from "@/components/admin-layout";
import { ensureSchema, getSupabase } from "@/lib/server/db";
import { requireAdminPage } from "@/lib/server/admin-access";
import { defaultCourses } from "@/lib/roadmap-courses";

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
  const topicCounts = new Map(Object.entries(defaultCourses).map(([id, course]) => [id, course.topics.length]));
  if (!savedCourses.error) {
    for (const course of savedCourses.data ?? []) {
      const content = course.content as { topics?: unknown };
      if (Array.isArray(content.topics)) topicCounts.set(course.id, content.topics.length);
    }
  }
  const customCourses = [...topicCounts.keys()].filter((id) => !(id in defaultCourses)).length;
  const totalTopics = [...topicCounts.values()].reduce((total, count) => total + count, 0);
  const metrics = [
    ["Курсы в каталоге", topicCounts.size, `Добавлено вручную: ${customCourses}`, "text-[#70e6ff]"],
    ["Темы в программах", totalTopics, "Всего по всем курсам", "text-[#b8a7ff]"],
    ["Пользователи", users.count ?? 0, `Новых сегодня: ${today.count ?? 0}`, "text-[#69ddb0]"],
    ["Ответы на практику", answers.count ?? 0, "Сохранены в базе", "text-[#ffd36d]"],
  ];
  return <AdminLayout active="/admin"><header className="mb-7"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Управление платформой</p><h1 className="mt-2 text-4xl font-bold text-[#edf4ff]">Админ-панель</h1><p className="mt-2 text-[#a7b7d0]">Выберите отдельный раздел в навигации слева.</p></header>
    <section aria-label="Статистика админ-панели" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value, detail, color]) => <article key={String(label)} className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611]"><p className="text-sm font-medium text-[#a7b7d0]">{label}</p><p className={`mt-3 break-words text-3xl font-bold ${color}`}>{value}</p><p className="mt-2 text-xs text-[#8091aa]">{detail}</p></article>)}</section>
    <section className="mt-7 grid gap-4 md:grid-cols-2">{[
      ["Редактор курсов", "Создавайте курсы и редактируйте их содержание.", "/admin/courses"],
      ["Пользователи", "Профили, роли аккаунтов и блокировки.", "/admin/users"],
      ["Ответы и прогресс", "Сохранённые практические ответы учеников.", "/admin/activity"],
      ["История курсов", "Версии содержания, записанные в Supabase.", "/admin/course-history"],
    ].map(([title, description, href]) => <Link key={href} href={href} className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611] transition hover:border-[#70e6ff]"><h2 className="text-lg font-bold text-[#edf4ff]">{title}</h2><p className="mt-2 text-sm text-[#a7b7d0]">{description}</p><span className="mt-4 inline-block text-sm font-semibold text-[#70e6ff]">Открыть →</span></Link>)}</section>
  </AdminLayout>;
}
