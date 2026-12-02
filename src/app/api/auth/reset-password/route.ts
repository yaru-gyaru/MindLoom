import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { ensurePasswordResetSchema, ensureSchema, getSupabase } from "@/lib/server/db";
import { requireSameOrigin } from "@/lib/server/auth";

export async function POST(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Ссылка или новый пароль не указаны." }, { status: 400 }); }
  const body = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[a-f0-9]{64}$/i.test(token)) return Response.json({ error: "Ссылка сброса недействительна или устарела." }, { status: 400 });
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return Response.json({ error: "Пароль должен содержать не менее 8 символов и не более 72 байт." }, { status: 400 });
  }

  try {
    await ensureSchema();
    await ensurePasswordResetSchema();
    const supabase = getSupabase();
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date().toISOString();
    const passwordHash = await hash(password, 12);
    const { data: reset, error: resetError } = await supabase.from("password_reset_tokens")
      .update({ used_at: now }).eq("token_hash", tokenHash).is("used_at", null).gt("expires_at", now)
      .select("user_id").maybeSingle();
    if (resetError) throw resetError;
    if (!reset) return Response.json({ error: "Ссылка сброса недействительна, уже использована или устарела. Запросите новую." }, { status: 400 });

    const { error: updateError } = await supabase.from("users").update({ password_hash: passwordHash, updated_at: now }).eq("id", reset.user_id);
    if (updateError) throw updateError;
    return Response.json({ message: "Пароль изменён. Теперь войдите с новым паролем." });
  } catch (error) {
    console.error("Password reset failed", error);
    return Response.json({ error: "Не удалось изменить пароль. Попробуйте позже." }, { status: 503 });
  }
}
