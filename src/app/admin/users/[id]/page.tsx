import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminLayout } from "@/components/admin-layout";
import { AdminUserControls } from "@/components/admin-user-controls";
import { requireAdminPage } from "@/lib/server/admin-access";
import { ensureSchema, getSupabase } from "@/lib/server/db";

export default async function AdminUserProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const currentUser = await requireAdminPage();
  const { id } = await params;
  if (id === currentUser.id) redirect("/profile");
  await ensureSchema();

  const db = getSupabase();
  const [{ data: account, error: accountError }, { data: progress, error: progressError }] = await Promise.all([
    db.from("users").select("id, display_name, surname, email, role, is_banned, created_at, bio, city, website, birth_date, learning_goals").eq("id", id).maybeSingle(),
    db.from("user_progress").select("assignment_id, answer, completed_at, updated_at").eq("user_id", id).order("updated_at", { ascending: false }).limit(10000),
  ]);
  if (accountError || progressError) throw new Error(`Не удалось загрузить профиль: ${(accountError ?? progressError)?.message}`);
  if (!account) notFound();

  const answers = (progress ?? []).filter((row) => row.answer?.trim());
  const completed = answers.filter((row) => row.completed_at).length;
  const joined = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long" }).format(new Date(account.created_at));
  const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });
  const fullName = `${account.display_name}${account.surname ? ` ${account.surname}` : ""}`;
  const details = [
    ["Электронная почта", account.email],
    ["Город", account.city],
    ["Дата рождения", account.birth_date ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "long" }).format(new Date(`${account.birth_date}T00:00:00`)) : ""],
    ["Сайт", account.website],
    ["О себе", account.bio],
    ["Цели обучения", account.learning_goals],
  ].filter(([, value]) => value);

  return <AdminLayout active="/admin/users"><header className="mb-6">
    <Link href="/admin/users" className="text-sm font-semibold text-[#70e6ff] hover:text-white">← К списку пользователей</Link>
    <p className="mt-5 text-sm font-semibold uppercase tracking-[0.16em] text-[#a99aff]">Профиль пользователя</p>
    <h1 className="mt-2 break-words text-4xl font-bold text-[#edf4ff]">{fullName}</h1>
    <p className="mt-2 font-mono text-xs text-[#8091aa]">ID: {account.id}</p>
  </header>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
      <section className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 shadow-[4px_4px_0_#030611] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold text-[#edf4ff]">Личная информация</h2><p className="mt-1 text-sm text-[#a7b7d0]">В MindLoom с {joined}</p></div><span className="rounded-full border border-[#344360] bg-[#17223b] px-3 py-1.5 text-xs font-semibold text-[#dbe5f5]">{account.role === "admin" ? "Администратор" : "Пользователь"}</span></div>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className="min-w-0 rounded-xl border border-[#344360] bg-[#0b1425] p-4 sm:col-span-1"><dt className="text-xs font-semibold uppercase tracking-wide text-[#8091aa]">{label}</dt><dd className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-[#edf4ff]">{value}</dd></div>)}</dl>
        <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-[#344360] bg-[#17223b] p-4"><p className="text-sm text-[#a7b7d0]">Ответы на задания</p><p className="mt-1 text-2xl font-bold text-[#70e6ff]">{answers.length}</p></div><div className="rounded-xl border border-[#344360] bg-[#17223b] p-4"><p className="text-sm text-[#a7b7d0]">Завершённые задания</p><p className="mt-1 text-2xl font-bold text-[#69ddb0]">{completed}</p></div></div>
      </section>
      <AdminUserControls userId={account.id} initialState={{ role: account.role, is_banned: account.is_banned }} />
    </div>
    <section className="mt-5 overflow-hidden rounded-2xl border border-[#344360] bg-[#10182c] shadow-[4px_4px_0_#030611]">
      <div className="border-b border-[#344360] p-5"><h2 className="text-xl font-semibold text-[#edf4ff]">Ответы на практические задания · {answers.length}</h2></div>
      {answers.length ? <div className="divide-y divide-[#263550]">{answers.map((item) => <article key={item.assignment_id} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-[#edf4ff]">Задание {item.assignment_id}</h3><span className="text-xs text-[#a7b7d0]">{item.completed_at ? `Завершено ${dateTime.format(new Date(item.completed_at))}` : `Черновик · ${dateTime.format(new Date(item.updated_at))}`}</span></div>
        <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#344360] bg-[#0b1425] p-3 font-mono text-xs leading-5 text-[#dbe5f5]">{item.answer}</pre>
      </article>)}</div> : <p className="p-5 text-sm text-[#a7b7d0]">Сохранённых ответов пока нет.</p>}
    </section>
  </AdminLayout>;
}
