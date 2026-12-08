import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ChangePasswordForm } from "@/components/change-password-form";
import { ProfileForm, type EditableProfile } from "@/components/profile-form";
import { LearningHistory } from "@/components/learning-history";
import { ensureSchema, getSupabase } from "@/lib/server/db";
import { getSessionUser } from "@/lib/server/auth";

async function ProfileContent() {
  const user = await getSessionUser();
  if (!user) {
    return <section className="mx-auto max-w-xl rounded-2xl border border-[#344360] bg-[#10182c] p-8 text-center shadow-[4px_4px_0_#030611]"><h1 className="text-2xl font-bold text-[#edf4ff]">Войдите в аккаунт</h1><p className="mt-3 text-[#a7b7d0]">Чтобы посмотреть профиль, сначала войдите.</p><Link href="/login" className="mt-5 inline-flex rounded-xl bg-[#7157b8] px-5 py-3 font-semibold text-white hover:bg-[#8066ca]">Перейти ко входу</Link></section>;
  }

  await ensureSchema();
  const { data: profile, error } = await getSupabase().from("users")
    .select("email, display_name, surname, bio, city, website, birth_date, learning_goals, role")
    .eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (!profile) return <section className="rounded-2xl border border-[#344360] bg-[#10182c] p-8 text-[#a7b7d0]">Не удалось найти профиль аккаунта.</section>;
  return <div className="mx-auto w-full max-w-4xl space-y-6"><ProfileForm initialProfile={profile} /><ChangePasswordForm /><LearningHistory /></div>;
}

export default function ProfilePage() {
  return <AppShell active="profile"><Suspense fallback={<div className="mx-auto max-w-xl rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-center text-[#a7b7d0]">Загружаем профиль…</div>}><ProfileContent /></Suspense></AppShell>;
}
