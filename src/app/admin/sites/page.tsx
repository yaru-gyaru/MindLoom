import { AdminLayout } from "@/components/admin-layout";
import { AdminSiteCatalog } from "@/components/admin-site-catalog";

export default function AdminSitesPage() {
  return <AdminLayout active="/admin/sites"><header className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#a694ff]">Настройка платформы</p><h1 className="mt-2 text-3xl font-bold">Страницы MindLoom</h1><p className="mt-2 text-sm text-slate-400">Создание и редактирование отдельных страниц.</p></header><AdminSiteCatalog full /></AdminLayout>;
}
