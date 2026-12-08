"use client";

import { useEffect, useState } from "react";

type Activity = { id: number; activity_type: string; course_id: string | null; topic_number: number | null; metadata: Record<string, unknown>; occurred_at: string };
const labels: Record<string, string> = {
  lesson_opened: "Открыт урок",
  practice_saved: "Сохранён ответ на практику",
  lesson_completed: "Завершён урок",
  quiz_started: "Начат проверочный тест",
  quiz_completed: "Завершён проверочный тест",
};

export function LearningHistory() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let cancelled = false;
    fetch("/api/learning-activity", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        const data = await response.json() as { activities?: Activity[] };
        if (!response.ok) throw new Error("Не удалось загрузить историю");
        if (!cancelled) { setActivities(data.activities ?? []); setStatus("ready"); }
      })
      .catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; };
  }, []);

  return <section className="profile-history w-full rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-[#edf4ff] sm:p-8">
    <h2 className="text-xl font-bold">История обучения</h2>
    <p className="mt-1 text-sm text-[#a7b7d0]">Последние сохранённые действия в аккаунте.</p>
    {status === "loading" ? <p className="mt-5 text-sm text-[#a7b7d0]">Загружаем историю…</p>
      : status === "error" ? <p role="status" className="mt-5 text-sm text-[#a7b7d0]">История пока недоступна. Проверьте таблицы обучения в Supabase.</p>
      : activities.length === 0 ? <p className="profile-history-empty">Здесь появятся пройденные уроки и результаты тестов.</p>
      : <ol className="mt-5 divide-y divide-[#344360]">{activities.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
        <div><p className="font-semibold">{labels[item.activity_type] ?? "Учебное действие"}</p><p className="mt-1 text-sm text-[#a7b7d0]">{item.course_id ?? "MindLoom"}{item.topic_number ? ` · тема ${item.topic_number}` : ""}{typeof item.metadata.score_percent === "number" ? ` · результат ${item.metadata.score_percent}%` : ""}</p></div>
        <time className="text-sm text-[#a7b7d0]" dateTime={item.occurred_at}>{new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.occurred_at))}</time>
      </li>)}</ol>}
  </section>;
}
