import { AdminLayout } from "@/components/admin-layout";
import { SortableTable, type SortableColumn } from "@/components/sortable-table";
import { requireAdminPage } from "@/lib/server/admin-access";
import { ensureSchema, getSupabase } from "@/lib/server/db";

const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminActivityPage() {
  await requireAdminPage();
  await ensureSchema();
  const db = getSupabase();
  const [{ data: accounts, error: usersError }, { data: progress, error: progressError }] = await Promise.all([
    db.from("users").select("id, display_name, surname, email").limit(5000),
    db.from("user_progress").select("user_id, assignment_id, answer, completed_at, updated_at").order("updated_at", { ascending: false }).limit(10000),
  ]);
  if (usersError || progressError) throw new Error(`Не удалось загрузить активность: ${(usersError ?? progressError)?.message}`);
  const byId = new Map((accounts ?? []).map((account) => [account.id, account]));
  const map = new Map<string, { user_id: string; assignment_id: string; submissions: number; completed: number; last_activity: string }>();
  for (const item of progress ?? []) {
    if (!item.answer?.trim()) continue;
    const key = `${item.user_id}:${item.assignment_id}`;
    const row = map.get(key) ?? { user_id: item.user_id, assignment_id: item.assignment_id, submissions: 0, completed: 0, last_activity: item.updated_at };
    row.submissions++;
    if (item.completed_at) row.completed++;
    if (item.updated_at > row.last_activity) row.last_activity = item.updated_at;
    map.set(key, row);
  }
  const rows = [...map.values()].map((item) => {
    const account = byId.get(item.user_id);
    return { id: `${item.user_id}:${item.assignment_id}`, user_id: item.user_id, profile_href: `/admin/users/${item.user_id}`, user_name: account ? `${account.display_name}${account.surname ? ` ${account.surname}` : ""}` : "Аккаунт не найден", email: account?.email ?? "", assignment_id: item.assignment_id, submissions: item.submissions, completed: item.completed, last_activity: dateTime.format(new Date(item.last_activity)), last_activity_sort: item.last_activity };
  });
  const columns: SortableColumn[] = [
    { key: "user_id", label: "ID пользователя", style: "muted" },
    { key: "user_name", label: "Пользователь", style: "strong" },
    { key: "email", label: "Почта", style: "muted", filter: true },
    { key: "assignment_id", label: "Задание", style: "strong", filter: true },
    { key: "submissions", label: "Ответов" },
    { key: "completed", label: "Завершено" },
    { key: "last_activity", sortKey: "last_activity_sort", label: "Последнее изменение", style: "muted", dateFilter: true },
  ];
  return <AdminLayout active="/admin/activity"><header className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Учебная активность</p><h1 className="mt-2 text-4xl font-bold text-[#edf4ff]">Ответы и прогресс</h1><p className="mt-2 text-[#a7b7d0]">Каждая строка принадлежит конкретному пользователю. Нажмите его имя или ID, чтобы открыть профиль.</p></header><section className="overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Сохранённые практические ответы</h2></div>{rows.length ? <SortableTable rows={rows} columns={columns} rowKey="id" minWidth="min-w-[1050px]" /> : <p className="p-6 text-sm text-[#a7b7d0]">Сохранённых ответов пока нет.</p>}</section></AdminLayout>;
}
