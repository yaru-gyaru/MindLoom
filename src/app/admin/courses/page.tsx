import { AdminLayout } from "@/components/admin-layout";
import { AdminCourseCatalog } from "@/components/admin-course-catalog";
import { requireAdminPage } from "@/lib/server/admin-access";

export default async function AdminCoursesPage() {
  await requireAdminPage();
  return <AdminLayout active="/admin/courses"><header className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Содержание платформы</p><h1 className="mt-2 text-4xl font-bold text-[#edf4ff]">Редактор курсов</h1><p className="mt-2 text-[#a7b7d0]">Выберите курс, чтобы открыть его редактор на отдельной странице.</p></header><AdminCourseCatalog /></AdminLayout>;
}
