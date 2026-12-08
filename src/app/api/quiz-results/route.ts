import { getSessionUser, requireSameOrigin } from "@/lib/server/auth";
import { ensureLearningRecordsSchema, getSupabase, supabaseSetupHint } from "@/lib/server/db";
import { questionPools, quizCourses, type QuizCourseId } from "@/lib/demo-quiz";

const courseIds = new Set<string>(quizCourses.map((course) => course.id));

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы посмотреть результаты." }, { status: 401 });
  try {
    await ensureLearningRecordsSchema();
    const { data, error } = await getSupabase().from("quiz_results").select("id, course_id, answers, correct_count, question_count, score_percent, completed_at")
      .eq("user_id", user.id).order("completed_at", { ascending: false }).limit(100);
    if (error) throw error;
    return Response.json({ results: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Quiz results load failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы сохранить результат." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Проверьте данные теста." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Проверьте данные теста." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const courseId = typeof input.courseId === "string" ? input.courseId : "";
  if (!courseIds.has(courseId)) return Response.json({ error: "Курс не найден." }, { status: 400 });
  const validCourse = courseId as QuizCourseId;

  try {
    await ensureLearningRecordsSchema();
    const supabase = getSupabase();
    if (input.action === "start") {
      const { error } = await supabase.from("learning_activity").insert({ user_id: user.id, activity_type: "quiz_started", course_id: validCourse });
      if (error) throw error;
      return Response.json({ saved: true });
    }
    if (input.action !== "complete") return Response.json({ error: "Неизвестное действие." }, { status: 400 });

    const questions = questionPools[validCourse];
    const answers = input.answers;
    if (!Array.isArray(answers) || answers.length !== questions.length || answers.some((answer, index) => !Number.isInteger(answer) || (answer as number) < 0 || (answer as number) >= questions[index].choices.length)) {
      return Response.json({ error: "Ответы теста заполнены некорректно." }, { status: 400 });
    }
    const correctCount = answers.reduce<number>((count, answer, index) => count + (answer === questions[index].correct ? 1 : 0), 0);
    const scorePercent = Math.round(correctCount / questions.length * 10000) / 100;
    const now = new Date().toISOString();
    const { data: result, error: resultError } = await supabase.from("quiz_results").insert({
      user_id: user.id, course_id: validCourse, answers, correct_count: correctCount,
      question_count: questions.length, score_percent: scorePercent, completed_at: now,
    }).select("id, course_id, answers, correct_count, question_count, score_percent, completed_at").single();
    if (resultError) throw resultError;
    const courseTitle = quizCourses.find((course) => course.id === validCourse)?.title ?? validCourse;
    const { error: notificationError } = await supabase.from("notifications").insert({
      user_id: user.id, type: "quiz_result", title: "Тест завершён", message: `Результат по курсу «${courseTitle}»: ${correctCount} из ${questions.length} правильных ответов (${scorePercent}%).`, href: `/results?course=${encodeURIComponent(validCourse)}`, created_at: now,
    });
    if (notificationError) console.error("Quiz result notification failed", notificationError);
    const { error: activityError } = await supabase.from("learning_activity").insert({
      user_id: user.id, activity_type: "quiz_completed", course_id: validCourse,
      metadata: { score_percent: scorePercent, correct_count: correctCount, question_count: questions.length }, occurred_at: now,
    });
    if (activityError) console.error("Quiz activity log failed", activityError);
    return Response.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Quiz result save failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503 });
  }
}
