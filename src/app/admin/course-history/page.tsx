import { AdminLayout } from "@/components/admin-layout";
import { SortableTable, type SortableColumn } from "@/components/sortable-table";
import { requireAdminPage } from "@/lib/server/admin-access";
import { ensureSchema, ensureCourseContentHistorySchema, getSupabase } from "@/lib/server/db";

const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminCourseHistoryPage() {
  await requireAdminPage();
  await ensureSchema();
  let setupError = "";
  let history: Awaited<ReturnType<ReturnType<typeof getSupabase>["from"]>> | null = null;
  try {
    await ensureCourseContentHistorySchema();
    const result = await getSupabase().from("course_content_history").select("id, course_id, course_title, change_type, changed_by, changed_at").order("changed_at", { ascending: false }).limit(500);
    if (result.error) throw result.error;
    history = result as never;
  } catch {
    setupError = "Выполните файл supabase/course-content.sql в SQL Editor Supabase, чтобы создать таблицу истории.";
  }
  const rows = history ? ((history as never as { data: Array<{ id: number; course_id: string; course_title: string; change_type: string; changed_by: string | null; changed_at: string }> }).data ?? []).map((change) => ({
    id: change.id,
    course_title: change.course_title,
    course_id: change.course_id,
    change_type: change.change_type === "created" ? "Создан" : "Изменён",
    changed_by: change.changed_by ?? "Система",
    changed_at: dateTime.format(new Date(change.changed_at)),
    changed_at_sort: change.changed_at,
  })) : [];
  const columns: SortableColumn[] = [
    { key: "id", label: "ID", style: "muted" },
    { key: "course_title", label: "Курс", style: "strong" },
    { key: "course_id", label: "ID курса", style: "muted" },
    { key: "change_type", label: "Изменение", filter: true },
    { key: "changed_by", label: "ID автора", style: "muted" },
    { key: "changed_at", sortKey: "changed_at_sort", label: "Дата", style: "muted" },
  ];
  return <AdminLayout active="/admin/course-history"><header className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Содержание платформы</p><h1 className="mt-2 text-4xl font-bold text-[#edf4ff]">История курсов</h1><p className="mt-2 text-[#a7b7d0]">Снимки содержания курса после создания и каждого сохранения.</p></header><section className="overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]"><div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Изменения · {rows.length}</h2></div>{setupError ? <p className="p-6 text-sm text-[#ffd36d]">{setupError}</p> : rows.length ? <SortableTable rows={rows} columns={columns} rowKey="id" minWidth="min-w-[900px]" /> : <p className="p-6 text-sm text-[#a7b7d0]">Изменений пока нет.</p>}</section></AdminLayout>;
}
