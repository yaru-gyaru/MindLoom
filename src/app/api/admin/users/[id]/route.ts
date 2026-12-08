import { getSessionUser, requireSameOrigin } from "@/lib/server/auth";
import { ensureSchema, getSupabase } from "@/lib/server/db";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  const actor = await getSessionUser();
  if (!actor) return Response.json({ error: "Войдите в аккаунт администратора." }, { status: 401 });
  if (actor.role !== "admin") return Response.json({ error: "Недостаточно прав." }, { status: 403 });

  const { id } = await params;
  if (!uuidPattern.test(id)) return Response.json({ error: "Неверный ID аккаунта." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Проверьте данные запроса." }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ error: "Проверьте данные запроса." }, { status: 400 });

  const input = body as Record<string, unknown>;
  const isRoleChange = input.role === "admin" || input.role === "user";
  const isBanChange = typeof input.isBanned === "boolean";
  if (isRoleChange === isBanChange) return Response.json({ error: "Укажите одну роль или состояние блокировки." }, { status: 400 });
  if (id === actor.id) return Response.json({ error: "Нельзя менять собственную роль или блокировать свой аккаунт." }, { status: 400 });

  try {
    await ensureSchema();
    const db = getSupabase();
    const { data: target, error: targetError } = await db.from("users")
      .select("id, role, is_banned").eq("id", id).maybeSingle();
    if (targetError) throw targetError;
    if (!target) return Response.json({ error: "Аккаунт не найден." }, { status: 404 });

    const willRemoveActiveAdmin = target.role === "admin" && !target.is_banned &&
      ((isRoleChange && input.role === "user") || (isBanChange && input.isBanned === true));
    if (willRemoveActiveAdmin) {
      const { count, error } = await db.from("users").select("id", { count: "exact", head: true })
        .eq("role", "admin").eq("is_banned", false);
      if (error) throw error;
      if ((count ?? 0) <= 1) return Response.json({ error: "Нельзя отключить последнего действующего администратора." }, { status: 409 });
    }

    const now = new Date().toISOString();
    const isBanned = input.isBanned === true;
    const update = isRoleChange
      ? { role: input.role as "admin" | "user", updated_at: now }
      : { is_banned: isBanned, banned_at: isBanned ? now : null, banned_by: isBanned ? actor.id : null, updated_at: now };
    const { data: updated, error } = await db.from("users").update(update).eq("id", id)
      .select("id, role, is_banned, banned_at").maybeSingle();
    if (error) throw error;
    if (!updated) return Response.json({ error: "Не удалось обновить аккаунт." }, { status: 404 });
    return Response.json({ user: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin user update failed", error);
    return Response.json({ error: "Не удалось обновить аккаунт." }, { status: 503 });
  }
}
