"use client";

import Link from "next/link";
import { CourseCard } from "@/components/course-card";
import { Icon } from "@/components/icons";
import { useCourseCatalog } from "@/lib/local-content";
import { getCompletedTopicCount } from "@/lib/course-progress";
import { useUserProgress } from "@/lib/use-user-progress";
import { quizCourses } from "@/lib/demo-quiz";

export function HomeCourseCards() {
  const courses = useCourseCatalog();
  const progress = useUserProgress();
  if (progress.status === "loading") return <div className="rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-sm text-slate-400">Загружаем твой прогресс…</div>;
  if (progress.status === "error") return <div role="status" className="rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-sm text-slate-400">Не удалось загрузить прогресс аккаунта. Обнови страницу.</div>;

  const relevantCourses = progress.status === "guest"
    ? courses.slice(0, 3)
    : courses.map((course) => ({ ...course, completed: getCompletedTopicCount(course, course.id, progress.completed) }))
      .filter((course) => course.completed > 0).slice(0, 3);

  if (relevantCourses.length === 0) return <div className="rounded-2xl border border-dashed border-[#344360] bg-[#10182c] p-6 text-center"><p className="text-sm text-slate-400">Начни первый урок — курс появится здесь с твоим реальным прогрессом.</p><Link href="/catalog" className="mt-3 inline-flex text-sm font-bold text-[#70e6ff]">Открыть каталог курсов →</Link></div>;
  return <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{relevantCourses.map((course) => <div key={course.id} className="home-course-item"><CourseCard course={course} /><div className="course-meta"><span>Тем: {course.topics.length}</span><span>Практические задания</span></div></div>)}</div>;
}

export function CompletedCourseReview() {
  const courses = useCourseCatalog();
  const progress = useUserProgress();
  if (progress.status !== "member") return null;
  const reviewCourses = quizCourses.filter((quizCourse) => {
    const course = courses.find((item) => item.id === quizCourse.id);
    return course && course.topics.length > 0 && getCompletedTopicCount(course, course.id, progress.completed) === course.topics.length;
  });
  if (reviewCourses.length === 0) return null;

  return <section aria-labelledby="completed-review-title" className="rounded-2xl border border-[#415574] bg-[#14283b] p-5 sm:p-6">
    <div className="mb-4 flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-[#0b1222] text-[#70e6ff]"><Icon name="layers" size={22} /></span><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a99aff]">Повторение</p><h2 id="completed-review-title" className="mt-1 text-lg font-bold text-[#eef2ff]">Закрепи пройденный курс</h2></div></div>
    <div className="grid gap-3 sm:grid-cols-2">{reviewCourses.map((course) => <Link key={course.id} href={`/review?course=${course.id}`} className="flex items-center gap-3 rounded-xl border border-[#344360] bg-[#10182c] p-4 transition hover:border-[#70e6ff]"><span className="min-w-0 flex-1"><span className="block truncate font-semibold text-[#eef2ff]">{course.title}</span><span className="mt-1 block text-sm text-slate-400">Курс завершён — вопросы для повторения готовы</span></span><Icon name="arrow" size={17} className="shrink-0 text-[#70e6ff]" /></Link>)}</div>
  </section>;
}

export function HomeProgressOverview() {
  const courses = useCourseCatalog();
  const progress = useUserProgress();
  if (progress.status !== "member") return null;
  const startedCourses = courses.map((course) => ({
    id: course.id,
    title: course.title,
    completed: getCompletedTopicCount(course, course.id, progress.completed),
    total: course.topics.length,
  })).filter((course) => course.completed > 0);
  if (startedCourses.length === 0) return null;

  const completedTopics = startedCourses.reduce((sum, course) => sum + course.completed, 0);
  const totalTopics = startedCourses.reduce((sum, course) => sum + course.total, 0);
  const percentage = totalTopics ? Math.round(completedTopics / totalTopics * 100) : 0;
  return <aside className="rounded-2xl border border-slate-200/75 bg-[#10182c] p-5">
    <h2 className="text-sm font-bold">Твой прогресс</h2>
    <div className="mt-5 flex items-center gap-4"><div className="flex size-20 shrink-0 items-center justify-center rounded-full border-[7px] border-[#766cf4] text-lg font-bold">{percentage}%</div><p className="text-sm leading-6 text-slate-400">Пройдено {completedTopics} из {totalTopics} уроков в начатых курсах.</p></div>
    <div className="mt-5 space-y-3 border-t border-slate-700 pt-4">{startedCourses.slice(0, 4).map((course) => <div key={course.id} className="flex items-center justify-between gap-3 text-sm"><span className="truncate text-slate-300">{course.title}</span><span className="shrink-0 font-semibold text-[#70e6ff]">{course.completed}/{course.total}</span></div>)}</div>
  </aside>;
}
