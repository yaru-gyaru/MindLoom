import { getSessionUser } from "@/lib/server/auth";
import { ensureLearningRecordsSchema, getSupabase, supabaseSetupHint } from "@/lib/server/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы посмотреть историю." }, { status: 401 });
  try {
    await ensureLearningRecordsSchema();
    const { data, error } = await getSupabase().from("learning_activity")
      .select("id, activity_type, course_id, topic_number, metadata, occurred_at")
      .eq("user_id", user.id).order("occurred_at", { ascending: false }).limit(100);
    if (error) throw error;
    return Response.json({ activities: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Learning activity load failed", error);
    return Response.json({ error: supabaseSetupHint(error) }, { status: 503 });
  }
}
