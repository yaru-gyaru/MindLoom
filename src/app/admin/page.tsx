import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { AdminCourseCatalog } from "@/components/admin-course-catalog";
import { SortableTable, type SortableColumn } from "@/components/sortable-table";
import { ensureSchema, getSupabase } from "@/lib/server/db";
import { getSessionUser } from "@/lib/server/auth";

type UserRow = {
  id: string;
  display_name: string;
  surname: string;
  email: string;
  role: "user" | "admin";
  created_at: string;
  saved_answers: number;
  completed_answers: number;
};

type ActivityRow = {
  user_id: string;
  assignment_id: string;
  submissions: number;
  completed: number;
  last_activity: string;
};

const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });

async function AdminDashboard() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return <section className="mx-auto max-w-xl rounded-2xl border border-[#344360] bg-[#10182c] p-8 text-center shadow-[4px_4px_0_#030611]"><h1 className="text-2xl font-bold text-[#edf4ff]">Доступ только для администратора</h1><p className="mt-3 text-[#a7b7d0]">Войдите в аккаунт с ролью администратора, чтобы открыть панель.</p><Link href="/" className="mt-5 inline-flex rounded-xl border border-[#344360] px-5 py-3 font-semibold text-[#70e6ff]">На главную</Link></section>;
  }

  await ensureSchema();
  const supabase = getSupabase();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [usersResult, progressResult, userCountResult, joinedTodayResult, answersResult, completedResult] = await Promise.all([
    supabase.from("users").select("id, display_name, surname, email, role, created_at").order("created_at", { ascending: false }).limit(5000),
    supabase.from("user_progress").select("user_id, assignment_id, answer, completed_at, updated_at").order("updated_at", { ascending: false }).limit(5000),
    supabase.from("users").select("id", { count: "exact", head: true }),
    supabase.from("users").select("id", { count: "exact", head: true }).gte("created_at", today.toISOString()),
    supabase.from("user_progress").select("assignment_id", { count: "exact", head: true }).neq("answer", ""),
    supabase.from("user_progress").select("assignment_id", { count: "exact", head: true }).not("completed_at", "is", null).neq("answer", ""),
  ]);
  const queryError = usersResult.error ?? progressResult.error ?? userCountResult.error ?? joinedTodayResult.error ?? answersResult.error ?? completedResult.error;
  if (queryError) throw new Error(`Supabase admin query failed: ${queryError.message}`);

  const progressRows = progressResult.data ?? [];
  const userProgress = new Map<string, { saved_answers: number; completed_answers: number }>();
  const activity = new Map<string, ActivityRow>();
  for (const row of progressRows) {
    if (!row.answer?.trim()) continue;
    const stats = userProgress.get(row.user_id) ?? { saved_answers: 0, completed_answers: 0 };
    stats.saved_answers += 1;
    if (row.completed_at) stats.completed_answers += 1;
    userProgress.set(row.user_id, stats);

    const activityId = `${row.user_id}:${row.assignment_id}`;
    const assignment = activity.get(activityId) ?? { user_id: row.user_id, assignment_id: row.assignment_id, submissions: 0, completed: 0, last_activity: row.updated_at };
    assignment.submissions += 1;
    if (row.completed_at) assignment.completed += 1;
    if (row.updated_at > assignment.last_activity) assignment.last_activity = row.updated_at;
    activity.set(activityId, assignment);
  }
  const accountRows = usersResult.data ?? [];
  const accountById = new Map(accountRows.map((account) => [account.id, account]));
  const users: UserRow[] = accountRows.slice(0, 20).map((account) => ({
    ...account,
    role: account.role as "user" | "admin",
    saved_answers: userProgress.get(account.id)?.saved_answers ?? 0,
    completed_answers: userProgress.get(account.id)?.completed_answers ?? 0,
  }));
  const activities = [...activity.values()].sort((a, b) => b.last_activity.localeCompare(a.last_activity)).slice(0, 12);
  const tableUsers = users.map((account) => ({
    id: account.id,
    name: `${account.display_name}${account.surname ? ` ${account.surname}` : ""}`,
    email: account.email,
    role: account.role === "admin" ? "Администратор" : "Пользователь",
    role_code: account.role,
    registration: dateTime.format(new Date(account.created_at)),
    registration_sort: account.created_at,
    saved_answers: account.saved_answers,
    completed_answers: account.completed_answers,
  }));
  const userColumns: SortableColumn[] = [
    { key: "id", label: "ID", style: "muted" },
    { key: "name", label: "Имя", style: "strong" },
    { key: "email", label: "Почта", style: "muted" },
    { key: "role", label: "Роль", style: "role" },
    { key: "registration", sortKey: "registration_sort", label: "Регистрация", style: "muted" },
    { key: "saved_answers", label: "Ответы" },
    { key: "completed_answers", label: "Завершено" },
  ];
  const tableActivities = activities.map((item) => ({
    id: `${item.user_id}:${item.assignment_id}`,
    user_id: item.user_id,
    user_name: accountById.get(item.user_id)?.display_name ?? "Аккаунт не найден",
    email: accountById.get(item.user_id)?.email ?? "",
    assignment_id: item.assignment_id,
    submissions: item.submissions,
    completed: item.completed,
    last_activity: dateTime.format(new Date(item.last_activity)),
    last_activity_sort: item.last_activity,
  }));
  const activityColumns: SortableColumn[] = [
    { key: "user_id", label: "ID пользователя", style: "muted" },
    { key: "user_name", label: "Пользователь", style: "strong" },
    { key: "email", label: "Почта", style: "muted" },
    { key: "assignment_id", label: "Задание", style: "strong" },
    { key: "submissions", label: "Ответов", style: "muted" },
    { key: "completed", label: "Завершено", style: "muted" },
    { key: "last_activity", sortKey: "last_activity_sort", label: "Последнее изменение", style: "muted" },
  ];
  const summary = { users: userCountResult.count ?? 0, joined_today: joinedTodayResult.count ?? 0, answers: answersResult.count ?? 0, completed: completedResult.count ?? 0 };
  const metrics = [
    { label: "Аккаунты", value: summary.users, detail: `Новых сегодня: ${summary.joined_today}`, color: "text-[#70e6ff]" },
    { label: "Ответы на практику", value: summary.answers, detail: "Сохранены в базе", color: "text-[#b8a7ff]" },
    { label: "Завершённые задания", value: summary.completed, detail: "По отметкам пользователей", color: "text-[#69ddb0]" },
    { label: "База данных", value: "Supabase", detail: "Подключение активно", color: "text-[#ffd36d]" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Управление платформой</p><h1 className="mt-2 text-3xl font-bold text-[#edf4ff] sm:text-4xl">Админ-панель</h1><p className="mt-2 text-[#a7b7d0]">Данные аккаунтов и практических заданий из Supabase.</p></div>
        <div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/30 px-4 py-2 text-sm font-semibold text-emerald-200"><span className="size-2 rounded-full bg-emerald-300" />Подключена: Supabase</span><Link href="/admin/courses/new" className="rounded-xl border border-[#8e79d2] bg-[#6651ac] px-4 py-2.5 text-sm font-bold text-white shadow-[0_3px_0_#382d62] hover:bg-[#7863c2]">Создать курс</Link></div>
      </header>

      <section aria-label="Статистика базы данных" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => <article key={metric.label} className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611]"><p className="text-sm font-medium text-[#a7b7d0]">{metric.label}</p><p className={`mt-3 break-words text-3xl font-bold ${metric.color}`}>{metric.value}</p><p className="mt-2 text-xs text-[#8091aa]">{metric.detail}</p></article>)}
      </section>

      <section className="mt-7"><div className="mb-4"><h2 className="text-xl font-semibold text-[#edf4ff]">Редактор курсов</h2><p className="mt-1 text-sm text-[#a7b7d0]">Создавай курсы или открывай существующие для редактирования.</p></div><AdminCourseCatalog /></section>

      <section className="mt-7 overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]">
        <div className="border-b border-[#344360] p-5 sm:px-6"><h2 className="text-xl font-semibold text-[#edf4ff]">Пользователи</h2><p className="mt-1 text-sm text-[#a7b7d0]">Последние 20 аккаунтов из таблицы users.</p></div>
        {tableUsers.length ? <SortableTable rows={tableUsers} columns={userColumns} rowKey="id" minWidth="min-w-[760px]" /> : <p className="p-6 text-sm text-[#a7b7d0]">Пользователей пока нет.</p>}
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]">
        <div className="border-b border-[#344360] p-5 sm:px-6"><h2 className="text-xl font-semibold text-[#edf4ff]">Практическая активность</h2><p className="mt-1 text-sm text-[#a7b7d0]">Сводка по сохранённым ответам из таблицы user_progress.</p></div>
        <p className="px-5 pt-4 text-sm text-[#a7b7d0]">Администратор видит общую активность аккаунтов; в каждой строке указаны владелец ответа и его почта.</p>
        {tableActivities.length ? <SortableTable rows={tableActivities} columns={activityColumns} rowKey="id" minWidth="min-w-[820px]" /> : <p className="p-6 text-sm text-[#a7b7d0]">Сохранённых ответов пока нет.</p>}
      </section>
    </div>
  );
}

export default function AdminPage() {
  return <AppShell active="admin"><Suspense fallback={<div className="rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-[#a7b7d0]">Загружаем данные админ-панели…</div>}><AdminDashboard /></Suspense></AppShell>;
}
