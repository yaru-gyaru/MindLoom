import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type UserRecord = {
  id: string; email: string; display_name: string; surname: string; bio: string; city: string;
  website: string; birth_date: string | null; learning_goals: string; password_hash: string;
  role: "user" | "admin"; is_banned: boolean; banned_at: string | null; banned_by: string | null; created_at: string; updated_at: string;
};
type ProgressRecord = {
  id: string; user_id: string; assignment_id: string; course_id: string; topic_number: number | null;
  answer: string; completed_at: string | null; updated_at: string;
};
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type CourseContentRecord = { id: string; content: Json; updated_by: string | null; created_at: string; updated_at: string };
type CourseContentHistoryRecord = { id: number; course_id: string; course_title: string; change_type: "created" | "updated"; content: Json; changed_by: string | null; changed_at: string };
type PasswordResetRecord = { token_hash: string; user_id: string; expires_at: string; used_at: string | null; created_at: string };
type QuizResultRecord = { id: string; user_id: string; course_id: string; answers: Json; correct_count: number; question_count: number; score_percent: number; completed_at: string };
type LearningActivityRecord = { id: number; user_id: string; activity_type: string; course_id: string | null; topic_number: number | null; metadata: Json; occurred_at: string };
type NotificationRecord = { id: string; user_id: string; type: string; title: string; message: string; href: string | null; created_at: string; read_at: string | null };
type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Row>; Relationships: [] };
type View<Row> = { Row: Row; Relationships: [] };
export type Database = {
  public: {
    Tables: {
      users: Table<UserRecord, Partial<UserRecord> & Pick<UserRecord, "id" | "email" | "display_name" | "password_hash">>;
      user_progress: Table<ProgressRecord, Partial<ProgressRecord> & Pick<ProgressRecord, "user_id" | "assignment_id">>;
      course_content: Table<CourseContentRecord, Partial<CourseContentRecord> & Pick<CourseContentRecord, "id" | "content">>;
      course_content_history: Table<CourseContentHistoryRecord, Partial<CourseContentHistoryRecord> & Pick<CourseContentHistoryRecord, "course_id" | "course_title" | "change_type" | "content">>;
      password_reset_tokens: Table<PasswordResetRecord, Pick<PasswordResetRecord, "token_hash" | "user_id" | "expires_at"> & Partial<PasswordResetRecord>>;
      quiz_results: Table<QuizResultRecord, Pick<QuizResultRecord, "user_id" | "course_id" | "answers" | "correct_count" | "question_count" | "score_percent"> & Partial<QuizResultRecord>>;
      learning_activity: Table<LearningActivityRecord, Pick<LearningActivityRecord, "user_id" | "activity_type"> & Partial<LearningActivityRecord>>;
      notifications: Table<NotificationRecord, Pick<NotificationRecord, "user_id" | "type" | "title" | "message"> & Partial<NotificationRecord>>;
    };
    Views: {
      admin_learning_overview: View<{ active_learners_7d: number; active_learners_30d: number; saved_answers: number; completed_answers: number; completion_rate: number }>;
      admin_weekly_registrations: View<{ week_start: string; registrations: number }>;
      admin_course_activity: View<{ course_id: string; learners: number; saved_answers: number; completed_answers: number }>;
      admin_topic_activity: View<{ course_id: string; topic_number: number; learners: number; saved_answers: number; completed_answers: number }>;
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

function assertServerSecretKey(key: string) {
  if (key.startsWith("sb_secret_")) return;
  if (key.startsWith("eyJ")) {
    try {
      const role = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString("utf8")).role;
      if (role === "service_role") return;
    } catch { /* Report the same safe configuration hint below. */ }
  }
  throw new Error("SUPABASE_SECRET_KEY must be a server secret key (sb_secret_ or service_role), not a publishable/anon key.");
}

const globalForSupabase = globalThis as typeof globalThis & {
  mindloomSupabase?: SupabaseClient<Database>;
  mindloomSupabaseSchema?: Promise<void>;
};

export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) throw new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.");
  assertServerSecretKey(secretKey);
  globalForSupabase.mindloomSupabase ??= createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  return globalForSupabase.mindloomSupabase;
}

export function supabaseSetupHint(error: unknown) {
  const message = error instanceof Error
    ? error.message
    : error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  if (/column\s+users\.(is_banned|banned_at|banned_by)\s+does not exist/i.test(message)) {
    return "В базе Supabase не хватает полей блокировки аккаунтов. Выполните supabase/schema.sql в SQL Editor проекта Supabase, затем перезапустите сайт.";
  }
  if (/quiz_results|learning_activity|notifications|learning-records\.sql/i.test(message)) {
    return "Таблицы результатов, истории и уведомлений ещё не созданы. Выполните supabase/learning-records.sql в SQL Editor проекта Supabase.";
  }
  if (message.includes("SUPABASE_URL")) return "Укажите адрес проекта в SUPABASE_URL в файле .env.local и перезапустите сайт.";
  if (message.includes("server secret key")) return "Укажите серверный Supabase Secret key (sb_secret_...) или service_role из Settings → API Keys. Publishable/anon key не подходит.";
  if (message.includes("permission denied for table")) return "У ключа Supabase нет доступа к таблицам. Используйте серверный Secret/service_role key, а не anon key.";
  if (message.includes("Supabase table")) return "Таблицы Supabase не найдены. Выполните supabase/schema.sql в SQL Editor проекта.";
  return "Не удалось подключиться к Supabase. Проверьте SUPABASE_URL, SUPABASE_SECRET_KEY и настройки проекта.";
}

export async function ensureSchema() {
  globalForSupabase.mindloomSupabaseSchema ??= (async () => {
    const supabase = getSupabase();
    for (const [table, column] of [["users", "id"], ["user_progress", "user_id"]] as const) {
      const { error } = await supabase.from(table).select(column).limit(0);
      if (error) throw new Error(`Supabase table "${table}" is unavailable. Run supabase/schema.sql in the Supabase SQL Editor. ${error.message}`);
    }
  })().catch((error) => {
    globalForSupabase.mindloomSupabaseSchema = undefined;
    throw error;
  });
  return globalForSupabase.mindloomSupabaseSchema;
}

export async function ensureCourseContentSchema() {
  const { error } = await getSupabase().from("course_content").select("id").limit(0);
  if (error) throw new Error(`Supabase table "course_content" is unavailable. Run supabase/course-content.sql in the Supabase SQL Editor. ${error.message}`);
}

export async function ensureCourseContentHistorySchema() {
  const { error } = await getSupabase().from("course_content_history").select("id").limit(0);
  if (error) throw new Error(`Supabase table "course_content_history" is unavailable. Run supabase/course-content.sql in the Supabase SQL Editor. ${error.message}`);
}

export async function ensureLearningAnalyticsSchema() {
  const supabase = getSupabase();
  for (const view of ["admin_learning_overview", "admin_weekly_registrations", "admin_course_activity", "admin_topic_activity"] as const) {
    const { error } = await supabase.from(view).select("*").limit(0);
    if (error) throw new Error(`Supabase analytics view "${view}" is unavailable. Run supabase/learning-analytics.sql in the Supabase SQL Editor. ${error.message}`);
  }
}

export async function ensurePasswordResetSchema() {
  const { error } = await getSupabase().from("password_reset_tokens").select("token_hash").limit(0);
  if (error) throw new Error(`Supabase table "password_reset_tokens" is unavailable. Run supabase/password-reset.sql in the Supabase SQL Editor. ${error.message}`);
}

export async function ensureLearningRecordsSchema() {
  const supabase = getSupabase();
  for (const [table, column] of [["quiz_results", "id"], ["learning_activity", "id"], ["notifications", "id"]] as const) {
    const { error } = await supabase.from(table).select(column).limit(0);
    if (error) throw new Error(`Supabase table "${table}" is unavailable. Run supabase/learning-records.sql in the Supabase SQL Editor. ${error.message}`);
  }
}
