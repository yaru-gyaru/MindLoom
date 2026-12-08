"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icons";
import { questionPools, quizCourses, type QuizCourseId } from "@/lib/demo-quiz";
import { useCourseCatalog } from "@/lib/local-content";
import { isCourseCompleted } from "@/lib/course-progress";
import { useUserProgress } from "@/lib/use-user-progress";

export default function ReviewPage() {
  const router = useRouter();
  const catalog = useCourseCatalog();
  const progress = useUserProgress();
  const availableCourses = useMemo(() => quizCourses.filter((quizCourse) => {
    const course = catalog.find((item) => item.id === quizCourse.id);
    return course && isCourseCompleted(course, course.id, progress.completed);
  }), [catalog, progress.completed]);
  const [selectedCourseId, setSelectedCourseId] = useState<QuizCourseId>("system");
  const courseId = availableCourses.some((course) => course.id === selectedCourseId)
    ? selectedCourseId
    : availableCourses[0]?.id ?? "system";
  const [step, setStep] = useState(0);
  const [savingResult, setSavingResult] = useState(false);
  const [saveError, setSaveError] = useState("");
  const startedCourses = useRef(new Set<string>());
  const questions = questionPools[courseId];
  const [answers, setAnswers] = useState<number[]>(() => Array(questionPools.system.length).fill(-1));
  const current = questions[step];
  const selected = answers[step];
  const selectedCourse = quizCourses.find((course) => course.id === courseId)!;
  const topics = Array.from(new Set(questions.map((question) => question.topic)));

  useEffect(() => {
    if (progress.status !== "member" || startedCourses.current.has(`${progress.userId}:${courseId}`)) return;
    startedCourses.current.add(`${progress.userId}:${courseId}`);
    void fetch("/api/quiz-results", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start", courseId }) });
  }, [courseId, progress.status, progress.userId]);

  useEffect(() => {
    const requestedCourse = new URLSearchParams(window.location.search).get("course");
    const nextCourse = availableCourses.find((course) => course.id === requestedCourse) ?? availableCourses[0];
    if (nextCourse && nextCourse.id !== selectedCourseId) {
      setSelectedCourseId(nextCourse.id);
      setStep(0);
      setAnswers(Array(questionPools[nextCourse.id].length).fill(-1));
    }
  }, [availableCourses, selectedCourseId]);
  function chooseCourse(nextCourse: QuizCourseId) {
    if (!availableCourses.some((course) => course.id === nextCourse)) return;
    setSelectedCourseId(nextCourse);
    setStep(0);
    setAnswers(Array(questionPools[nextCourse].length).fill(-1));
    const url = new URL(window.location.href);
    url.searchParams.set("course", nextCourse);
    window.history.replaceState(null, "", url);
  }

  function selectAnswer(index: number) {
    setAnswers((previous) => previous.map((answer, position) => position === step ? index : answer));
  }

  async function continueQuiz() {
    if (selected < 0) return;
    if (step === questions.length - 1) {
      if (!progress.userId || savingResult) return;
      setSavingResult(true);
      setSaveError("");
      try {
        const response = await fetch("/api/quiz-results", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "complete", courseId, answers }) });
        const data = await response.json().catch(() => null) as { error?: string } | null;
        if (!response.ok) throw new Error(data?.error || "Не удалось сохранить результат теста.");
        try {
          const key = `mindloom-review-results-v2-${progress.userId}`;
          const saved = JSON.parse(window.localStorage.getItem(key) ?? "{}") as Record<string, { answers: number[]; completedAt: number }>;
          saved[courseId] = { answers, completedAt: Date.now() };
          window.localStorage.setItem(key, JSON.stringify(saved));
        } catch { /* The database remains the source of truth. */ }
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Не удалось сохранить результат теста.");
        setSavingResult(false);
        return;
      }
      router.push(`/results?course=${courseId}`);
    } else {
      setStep((previous) => previous + 1);
    }
  }

  if (progress.status === "loading") return <AppShell active="review"><div className="rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-[#a7b7d0]">Проверяем завершённые курсы…</div></AppShell>;
  if (progress.status === "error") return <AppShell active="review"><div role="alert" className="rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-[#a7b7d0]">Не удалось загрузить прогресс. <button type="button" className="font-bold text-[#70e6ff]" onClick={() => void progress.refresh()}>Повторить</button></div></AppShell>;
  if (progress.status === "guest") return <AppShell active="review"><div className="rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-[#a7b7d0]">Войди в аккаунт, чтобы открыть повторение.</div></AppShell>;
  if (availableCourses.length === 0) return <AppShell active="review"><div className="rounded-2xl border border-[#344360] bg-[#10182c] p-7 text-center text-[#a7b7d0]"><h1 className="text-xl font-bold text-[#eef2ff]">Повторение пока закрыто</h1><p className="mt-2">Заверши все уроки курса — тогда здесь появятся вопросы по нему.</p><Link href="/catalog" className="mt-4 inline-flex font-bold text-[#70e6ff]">Открыть каталог курсов →</Link></div></AppShell>;

  return <AppShell active="review">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#655f83]">Интервальное повторение · демо</p><h1 className="mt-2 text-3xl font-bold tracking-[-0.045em] sm:text-4xl">Время закрепить знания</h1><p className="mt-2 text-base leading-7 text-slate-600">Выберите курс, ответьте на вопросы и посмотрите разбор.</p></div>
      <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600"><span>Курс</span><select value={courseId} onChange={(event) => chooseCourse(event.target.value as QuizCourseId)} className="max-w-48 bg-transparent font-bold text-[#6258f4] outline-none">{availableCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
    </div>

    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-[24px] bg-[#1d2348] p-7 text-white sm:p-8">
          <div className="absolute -right-10 -top-20 size-65 rounded-full border border-white/10" /><div className="absolute right-10 top-4 size-40 rounded-full border border-white/10" />
          <div className="relative flex flex-wrap items-center gap-5"><div className="flex size-15 shrink-0 items-center justify-center rounded-2xl bg-[#756cf1] text-white"><Icon name="layers" size={28} /></div><div><p className="text-sm font-semibold text-[#c1bbff]">ПОВТОРЕНИЕ НА СЕГОДНЯ</p><h2 className="mt-1 text-2xl font-bold">{questions.length} вопросов по {topics.length} темам</h2><p className="mt-1 text-sm text-[#bfc5df]">{selectedCourse.title}</p></div><div className="ml-auto rounded-xl bg-white/10 px-4 py-3 text-center"><p className="text-2xl font-bold">{String(step + 1).padStart(2, "0")}<span className="text-sm text-[#beb8ff]">/{String(questions.length).padStart(2, "0")}</span></p><p className="text-sm text-[#bfc5df]">вопрос</p></div></div>
          <div className="relative mt-7 flex gap-1.5" aria-label={`Вопрос ${step + 1} из ${questions.length}`}>{questions.map((_, index) => <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-[#a59eff]" : "bg-white/20"}`} />)}</div>
        </section>

        <section className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_4px_20px_rgba(29,34,72,0.03)] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3"><span className="inline-flex items-center gap-2 rounded-full bg-[#f0efff] px-3 py-1.5 text-sm font-semibold text-[#7166f6]"><Icon name="book" size={14} /> {current.roadmap} · {current.topic}</span><span className="text-sm font-medium text-slate-500">Вопрос {step + 1} из {questions.length}</span></div>
          <h2 className="mt-7 max-w-xl text-xl font-bold leading-8 tracking-[-0.025em] sm:text-2xl">{current.question}</h2><p className="mt-2 text-sm text-slate-500">Выберите один вариант ответа</p>
          <div className="mt-7 space-y-3" role="group" aria-label="Варианты ответа">{current.choices.map((choice, index) => <button key={choice} type="button" onClick={() => selectAnswer(index)} aria-pressed={selected === index} className={`flex w-full items-center gap-4 rounded-xl border px-4 py-4 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e6ff] ${selected === index ? "border-[#a99aff] bg-[#28305b] text-[#eef2ff]" : "border-[#394967] bg-[#10182c] text-slate-300 hover:border-[#70e6ff] hover:bg-[#17223b]"}`}><span className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${selected === index ? "bg-[#756bf1] text-white" : "bg-[#17223b] text-slate-300"}`}>{String.fromCharCode(65 + index)}</span><span>{choice}</span>{selected === index && <Icon name="check" size={17} className="ml-auto shrink-0 text-[#70e6ff]" />}</button>)}</div>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6"><div><p className="text-sm text-slate-500">Ответ проверится после завершения всех вопросов.</p>{saveError && <p role="alert" className="mt-2 text-sm text-rose-300">{saveError}</p>}</div><button type="button" disabled={selected < 0 || savingResult} onClick={() => void continueQuiz()} className="inline-flex items-center gap-2 min-h-11 rounded-xl bg-[#7166f6] px-5 py-3 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6258f4] hover:bg-[#6258e8] disabled:cursor-not-allowed disabled:opacity-40">{savingResult ? "Сохраняем…" : step === questions.length - 1 ? "Показать результат" : "Следующий вопрос"} <Icon name="arrow" size={15} /></button></div>
        </section>
      </div>

      <aside className="space-y-5"><section className="rounded-[22px] border border-slate-200/80 bg-white p-6"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#fff1e6] text-[#eb9b60]"><Icon name="flame" size={21} /></span><div><p className="text-sm font-bold">Серия: 3 дня</p><p className="mt-0.5 text-sm text-slate-500">Демо показатель</p></div></div><div className="mt-6 grid grid-cols-7 gap-1.5">{["П", "В", "С", "Ч", "П", "С", "В"].map((day, index) => <div key={index} className="text-center"><span className={`flex aspect-square items-center justify-center rounded-lg text-sm ${index < 3 ? "bg-[#e9e6ff] font-bold text-[#7166f6]" : "bg-[#f5f6f9] text-slate-500"}`}>{index < 3 ? <Icon name="check" size={13} /> : day}</span><p className="mt-1.5 text-sm text-slate-500">{day}</p></div>)}</div><p className="mt-5 border-t border-slate-100 pt-4 text-sm leading-5 text-slate-500">Регулярное повторение помогает переносить знания в долгосрочную память.</p></section>
      <section className="rounded-[22px] border border-slate-200/80 bg-white p-6"><h2 className="text-sm font-bold">Темы этого курса</h2><div className="mt-5 space-y-4">{topics.map((topic) => <div key={topic} className="flex items-start gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eeecff] text-[#7166f6]"><Icon name="book" size={16} /></span><div><p className="text-sm font-semibold">{topic}</p><p className="mt-1 text-sm text-slate-500">{questions.filter((question) => question.topic === topic).length} вопросов</p></div></div>)}</div></section><Link href="/roadmap" className="flex items-center justify-center gap-2 rounded-xl border border-[#394967] bg-[#17223b] px-4 py-3 text-sm font-semibold text-[#70e6ff] hover:border-[#70e6ff] hover:bg-[#1c2941]">Вернуться к карте <Icon name="arrow" size={15} /></Link></aside>
    </div>
  </AppShell>;
}
