import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type UserRecord = {
  id: string; email: string; display_name: string; surname: string; bio: string; city: string;
  website: string; birth_date: string | null; learning_goals: string; password_hash: string;
  role: "user" | "admin"; is_banned: boolean; banned_at: string | null; banned_by: string | null; created_at: string; updated_at: string;
};
type ProgressRecord = {
  user_id: string; assignment_id: string; answer: string; completed_at: string | null; updated_at: string;
};
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type CourseContentRecord = { id: string; content: Json; updated_by: string | null; created_at: string; updated_at: string };
type CourseContentHistoryRecord = { id: number; course_id: string; course_title: string; change_type: "created" | "updated"; content: Json; changed_by: string | null; changed_at: string };
type PasswordResetRecord = { token_hash: string; user_id: string; expires_at: string; used_at: string | null; created_at: string };
type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Row>; Relationships: [] };
export type Database = {
  public: {
    Tables: {
      users: Table<UserRecord, Partial<UserRecord> & Pick<UserRecord, "id" | "email" | "display_name" | "password_hash">>;
      user_progress: Table<ProgressRecord, Partial<ProgressRecord> & Pick<ProgressRecord, "user_id" | "assignment_id">>;
      course_content: Table<CourseContentRecord, Partial<CourseContentRecord> & Pick<CourseContentRecord, "id" | "content">>;
      course_content_history: Table<CourseContentHistoryRecord, Partial<CourseContentHistoryRecord> & Pick<CourseContentHistoryRecord, "course_id" | "course_title" | "change_type" | "content">>;
      password_reset_tokens: Table<PasswordResetRecord, Pick<PasswordResetRecord, "token_hash" | "user_id" | "expires_at"> & Partial<PasswordResetRecord>>;
    };
    Views: Record<string, never>;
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

export async function ensurePasswordResetSchema() {
  const { error } = await getSupabase().from("password_reset_tokens").select("token_hash").limit(0);
  if (error) throw new Error(`Supabase table "password_reset_tokens" is unavailable. Run supabase/password-reset.sql in the Supabase SQL Editor. ${error.message}`);
}
