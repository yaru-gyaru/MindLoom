import { createHash, randomBytes } from "node:crypto";
import { ensurePasswordResetSchema, ensureSchema, getSupabase } from "@/lib/server/db";
import { requireSameOrigin } from "@/lib/server/auth";

const genericMessage = "Если аккаунт с таким адресом существует, на почту отправлена ссылка для сброса пароля.";

export async function POST(request: Request) {
  if (!requireSameOrigin(request)) return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Укажите адрес электронной почты." }, { status: 400 }); }
  const email = input && typeof input === "object" && "email" in input && typeof input.email === "string"
    ? input.email.trim().toLowerCase()
    : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "Укажите корректный адрес электронной почты." }, { status: 400 });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM;
  if (!resendKey || !emailFrom) {
    return Response.json({ error: "Сброс пароля пока не настроен: добавьте RESEND_API_KEY и EMAIL_FROM в .env.local." }, { status: 503 });
  }

  try {
    await ensureSchema();
    await ensurePasswordResetSchema();
    const supabase = getSupabase();
    const { data: user, error: userError } = await supabase.from("users")
      .select("id, display_name").eq("email", email).maybeSingle();
    if (userError) throw userError;
    if (!user) return Response.json({ message: genericMessage });

    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
    await supabase.from("password_reset_tokens").delete().eq("user_id", user.id);
    const { error: insertError } = await supabase.from("password_reset_tokens").insert({
      token_hash: tokenHash, user_id: user.id, expires_at: expiresAt,
    });
    if (insertError) throw insertError;

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: emailFrom,
        to: [email],
        subject: "Сброс пароля MindLoom",
        html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#182238"><h2>Сброс пароля MindLoom</h2><p>Здравствуйте, ${escapeHtml(user.display_name)}.</p><p>Чтобы задать новый пароль, перейдите по ссылке. Она действует 30 минут и может быть использована один раз.</p><p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#6651ac;color:white;text-decoration:none;border-radius:8px">Задать новый пароль</a></p><p>Если вы не запрашивали сброс, просто проигнорируйте письмо.</p></div>`,
      }),
    });
    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      console.error("Password reset email failed", emailResponse.status, errorText.slice(0, 500));
      await supabase.from("password_reset_tokens").delete().eq("token_hash", tokenHash);
      return Response.json({ error: "Не удалось отправить письмо. Проверьте настройки Resend и адрес отправителя." }, { status: 502 });
    }
    return Response.json({ message: genericMessage });
  } catch (error) {
    console.error("Password reset request failed", error);
    return Response.json({ error: "Не удалось начать сброс пароля. Проверьте настройки базы данных." }, { status: 503 });
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}
