import { getSessionUser, requireSameOrigin } from "@/lib/server/auth";
import { ensureLearningRecordsSchema, getSupabase, supabaseSetupHint } from "@/lib/server/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы посмотреть уведомления." }, { status: 401 });
  try {
    await ensureLearningRecordsSchema();
    const supabase = getSupabase();
    const [{ data, error }, { count, error: countError }] = await Promise.all([
      supabase.from("notifications").select("id, type, title, message, href, created_at, read_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
      supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    ]);
    if (error) throw error;
    if (countError) throw countError;
    const notifications = data ?? [];
    return Response.json({ notifications, unreadCount: count ?? 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Notifications load failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы изменить уведомления." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Некорректный запрос." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Некорректный запрос." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (input.markAll !== true && (typeof input.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id))) return Response.json({ error: "Не выбрано уведомление." }, { status: 400 });
  try {
    await ensureLearningRecordsSchema();
    let query = getSupabase().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
    if (input.markAll !== true) query = query.eq("id", input.id as string);
    const { error } = await query;
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) {
    console.error("Notification update failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503 });
  }
}
