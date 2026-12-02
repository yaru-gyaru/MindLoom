import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/reset-password-form";

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#080d19] text-[#e7efff]">Загружаем форму…</main>}><ResetPasswordForm /></Suspense>;
}
