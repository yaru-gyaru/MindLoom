import { AdminLayout } from "@/components/admin-layout";
import { SortableTable, type SortableColumn } from "@/components/sortable-table";
import { requireAdminPage } from "@/lib/server/admin-access";
import { ensureSchema, getSupabase } from "@/lib/server/db";

const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminUsersPage() {
  const currentUser = await requireAdminPage();
  await ensureSchema();
  const db = getSupabase();
  const [{ data: accounts, error: usersError }, { data: progress, error: progressError }] = await Promise.all([
    db.from("users").select("id, display_name, surname, email, role, is_banned, city, birth_date, learning_goals, created_at, updated_at").order("created_at", { ascending: false }).limit(5000),
    db.from("user_progress").select("user_id, answer, completed_at").limit(10000),
  ]);
  if (usersError || progressError) throw new Error(`Не удалось загрузить пользователей: ${(usersError ?? progressError)?.message}`);
  const stats = new Map<string, { answers: number; completed: number }>();
  for (const row of progress ?? []) {
    if (!row.answer?.trim()) continue;
    const entry = stats.get(row.user_id) ?? { answers: 0, completed: 0 };
    entry.answers++;
    if (row.completed_at) entry.completed++;
    stats.set(row.user_id, entry);
  }
  const rows = (accounts ?? []).map((account) => ({
    id: account.id,
    profile_href: account.id === currentUser.id ? "/profile" : `/admin/users/${account.id}`,
    name: `${account.display_name}${account.surname ? ` ${account.surname}` : ""}`,
    email: account.email,
    city: account.city || "—",
    birth_date: account.birth_date || "—",
    learning_goals: account.learning_goals || "—",
    role: account.role === "admin" ? "Администратор" : "Пользователь",
    role_code: account.role,
    is_banned: String(account.is_banned),
    registration: dateTime.format(new Date(account.created_at)),
    registration_sort: account.created_at,
    updated: dateTime.format(new Date(account.updated_at)),
    updated_sort: account.updated_at,
    answers: stats.get(account.id)?.answers ?? 0,
    completed: stats.get(account.id)?.completed ?? 0,
  }));
  const columns: SortableColumn[] = [
    { key: "id", label: "ID", style: "muted" },
    { key: "name", label: "Имя", style: "strong" },
    { key: "email", label: "Почта", style: "muted" },
    { key: "city", label: "Город", style: "muted", filter: true },
    { key: "birth_date", label: "Дата рождения", style: "muted" },
    { key: "learning_goals", label: "Цели обучения", style: "muted" },
    { key: "role", label: "Роль", style: "role", filter: true },
    { key: "registration", sortKey: "registration_sort", label: "Регистрация", style: "muted", dateFilter: true },
    { key: "updated", sortKey: "updated_sort", label: "Обновлён", style: "muted", dateFilter: true },
    { key: "answers", label: "Ответы" },
    { key: "completed", label: "Завершено" },
  ];
  return <AdminLayout active="/admin/users"><header className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Аккаунты</p><h1 className="mt-2 text-4xl font-bold text-[#edf4ff]">Пользователи</h1><p className="mt-2 text-[#a7b7d0]">Откройте имя или ID, чтобы посмотреть профиль. Нажмите заголовок для сортировки, значок рядом с «Ролью» — чтобы выбрать тип аккаунта.</p></header>
    <section className="overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Аккаунты · {rows.length}</h2><p className="mt-1 text-sm text-[#a7b7d0]">Администратор может менять роль и блокировать пользовательские аккаунты.</p></div>{rows.length ? <SortableTable rows={rows} columns={columns} rowKey="id" minWidth="min-w-[980px]" /> : <p className="p-6 text-sm text-[#a7b7d0]">Пользователей пока нет.</p>}</section>
  </AdminLayout>;
}
