import { getSessionUser, requireSameOrigin } from "@/lib/server/auth";
import { ensureCourseContentHistorySchema, ensureCourseContentSchema, ensureLearningRecordsSchema, ensureSchema, getSupabase, type Json } from "@/lib/server/db";

function isCourseContent(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const course = value as Record<string, unknown>;
  return typeof course.title === "string"
    && typeof course.category === "string"
    && typeof course.description === "string"
    && Array.isArray(course.tags)
    && Array.isArray(course.topics)
    && course.topics.every((topic) => topic && typeof topic === "object" && !Array.isArray(topic));
}

export async function GET() {
  try {
    await ensureCourseContentSchema();
    const { data, error } = await getSupabase().from("course_content")
      .select("id, content, updated_at").order("updated_at", { ascending: false });
    if (error) throw error;
    return Response.json({ courses: data ?? [] }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Course content load failed", error);
    return Response.json({ error: "Не удалось загрузить общие изменения курсов." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт администратора." }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "Редактировать курсы может только администратор." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Проверьте данные курса." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Проверьте данные курса." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const id = typeof input.id === "string" ? input.id : "";
  if (!/^[a-z0-9_-]{1,80}$/i.test(id) || !isCourseContent(input.content)) {
    return Response.json({ error: "В курсе должны быть название, категория, описание и список тем." }, { status: 400 });
  }
  if (JSON.stringify(input.content).length > 5_000_000) {
    return Response.json({ error: "Размер содержимого курса превышает 5 МБ." }, { status: 413 });
  }

  try {
    await ensureCourseContentSchema();
    await ensureCourseContentHistorySchema();
    const now = new Date().toISOString();
    const { data, error } = await getSupabase().from("course_content").upsert({
      id, content: input.content as Json, updated_by: user.id, updated_at: now,
    }, { onConflict: "id" }).select("id, content, updated_at").single();
    if (error) throw error;
    try {
      await ensureSchema();
      await ensureLearningRecordsSchema();
      const { data: recipients, error: recipientsError } = await getSupabase().from("users").select("id").eq("role", "user").neq("id", user.id);
      if (recipientsError) throw recipientsError;
      if (recipients?.length) {
        const title = typeof (input.content as Record<string, unknown>).title === "string" ? (input.content as Record<string, unknown>).title as string : id;
        const { error: notificationError } = await getSupabase().from("notifications").insert(recipients.map((recipient) => ({
          user_id: recipient.id, type: "course_updated", title: "Обновлён курс", message: `В курсе «${title}» появилось новое содержание.`, href: `/roadmap/${encodeURIComponent(id)}`,
        })));
        if (notificationError) throw notificationError;
      }
    } catch (notificationError) {
      // A notification delivery issue must not undo the saved course content.
      console.error("Course update notifications failed", notificationError);
    }
    return Response.json({ course: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Course content save failed", error);
    return Response.json({ error: "Не удалось сохранить курс в базе данных." }, { status: 503 });
  }
}
