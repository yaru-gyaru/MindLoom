import { compare, hash } from "bcryptjs";
import { getSessionUser, requireSameOrigin } from "@/lib/server/auth";
import { ensureSchema, getSupabase } from "@/lib/server/db";

export async function PUT(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы изменить пароль." }, { status: 401 });

  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Проверьте заполненные поля." }, { status: 400 }); }
  const body = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword) return Response.json({ error: "Введите текущий пароль." }, { status: 400 });
  if (newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
    return Response.json({ error: "Новый пароль должен содержать не менее 8 символов и не более 72 байт." }, { status: 400 });
  }

  try {
    await ensureSchema();
    const supabase = getSupabase();
    const { data: account, error: accountError } = await supabase.from("users")
      .select("password_hash").eq("id", user.id).maybeSingle();
    if (accountError) throw accountError;
    if (!account || !await compare(currentPassword, account.password_hash)) {
      return Response.json({ error: "Текущий пароль указан неверно." }, { status: 400 });
    }
    if (await compare(newPassword, account.password_hash)) {
      return Response.json({ error: "Новый пароль должен отличаться от текущего." }, { status: 400 });
    }

    const passwordHash = await hash(newPassword, 12);
    const { error: updateError } = await supabase.from("users").update({
      password_hash: passwordHash,
      updated_at: new Date().toISOString(),
    }).eq("id", user.id);
    if (updateError) throw updateError;
    return Response.json({ message: "Пароль успешно изменён." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Change password failed", error);
    return Response.json({ error: "Не удалось изменить пароль. Попробуйте позже." }, { status: 503 });
  }
}
