import { ensureLearningRecordsSchema, ensureSchema, getSupabase, supabaseSetupHint } from "@/lib/server/db";
import { getSessionUser, requireSameOrigin } from "@/lib/server/auth";

const maxBodyLength = 18_000;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы загрузить прогресс." }, { status: 401 });
  try {
    await ensureSchema();
    const { data: rows, error } = await getSupabase().from("user_progress")
      .select("assignment_id, answer, completed_at").eq("user_id", user.id).order("updated_at", { ascending: false });
    if (error) throw error;
    const answers: Record<string, string> = {};
    const completed: string[] = [];
    for (const row of rows ?? []) {
      if (row.answer) answers[row.assignment_id] = row.answer;
      // Older clients could mark a mission done with an empty practice field.
      // Treat those rows as incomplete so they can be submitted again.
      if (row.completed_at && typeof row.answer === "string" && row.answer.trim()) completed.push(row.assignment_id);
    }
    return Response.json({ userId: user.id, answers, completed }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Progress load failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы сохранить прогресс." }, { status: 401 });
  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > maxBodyLength) return Response.json({ error: "Ответ слишком большой." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Не удалось прочитать данные." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return Response.json({ error: "Некорректные данные." }, { status: 400 });
  const data = body as Record<string, unknown>;
  const assignmentId = typeof data.assignmentId === "string" ? data.assignmentId : "";
  if (!/^[a-z0-9_-]{1,80}:\d{1,4}$/i.test(assignmentId)) return Response.json({ error: "Некорректный урок." }, { status: 400 });
  try {
    await ensureSchema();
    let activityTableReady = true;
    try { await ensureLearningRecordsSchema(); }
    catch (activitySchemaError) { activityTableReady = false; console.error("Learning activity table is unavailable", activitySchemaError); }
    const supabase = getSupabase();
    const [courseId, topicValue] = assignmentId.split(":");
    const topicNumber = Number(topicValue);
    if (data.action === "open") {
      if (activityTableReady) {
        const { error } = await supabase.from("learning_activity").insert({ user_id: user.id, activity_type: "lesson_opened", course_id: courseId, topic_number: topicNumber });
        if (error) console.error("Lesson open activity log failed", error);
      }
      return Response.json({ saved: true });
    }
    if (data.action === "answer") {
      if (typeof data.answer !== "string" || Buffer.byteLength(data.answer, "utf8") > 16_000) return Response.json({ error: "Некорректный ответ." }, { status: 400 });
      const { error } = await supabase.from("user_progress").upsert({
        user_id: user.id, assignment_id: assignmentId, answer: data.answer, updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,assignment_id" });
      if (error) throw error;
      return Response.json({ saved: true });
    }
    if (data.action === "complete") {
      const answer = typeof data.answer === "string" ? data.answer : "";
      if (!answer.trim()) return Response.json({ error: "Сначала запишите решение практического задания." }, { status: 400 });
      if (Buffer.byteLength(answer, "utf8") > 16_000) return Response.json({ error: "Ответ слишком большой." }, { status: 413 });
      const { data: existing, error: readError } = await supabase.from("user_progress")
        .select("completed_at").eq("user_id", user.id).eq("assignment_id", assignmentId).maybeSingle();
      if (readError) throw readError;
      const now = new Date().toISOString();
      const { error } = await supabase.from("user_progress").upsert({
        user_id: user.id, assignment_id: assignmentId, answer, completed_at: existing?.completed_at ?? now, updated_at: now,
      }, { onConflict: "user_id,assignment_id" });
      if (error) throw error;
      if (activityTableReady) {
        const { error: savedActivityError } = await supabase.from("learning_activity").insert({
          user_id: user.id, activity_type: "practice_saved", course_id: courseId, topic_number: topicNumber,
          metadata: { answer_length: answer.trim().length }, occurred_at: now,
        });
        if (savedActivityError) console.error("Practice activity log failed", savedActivityError);
        const { error: activityError } = await supabase.from("learning_activity").insert({
          user_id: user.id, activity_type: "lesson_completed", course_id: courseId, topic_number: topicNumber,
          metadata: { answer_length: answer.trim().length }, occurred_at: now,
        });
        if (activityError) console.error("Lesson activity log failed", activityError);
      }
      return Response.json({ saved: true });
    }
    return Response.json({ error: "Неизвестное действие." }, { status: 400 });
  } catch (error) {
    console.error("Progress save failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
