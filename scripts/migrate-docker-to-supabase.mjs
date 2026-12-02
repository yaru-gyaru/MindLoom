import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const { Client } = pg;
const databaseUrl = process.env.DATABASE_URL;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!databaseUrl || !supabaseUrl || !supabaseKey) {
  throw new Error("Set DATABASE_URL, SUPABASE_URL, and SUPABASE_SECRET_KEY in .env.local before migration.");
}
if (supabaseKey.startsWith("eyJ")) {
  let role = "";
  try { role = JSON.parse(Buffer.from(supabaseKey.split(".")[1] ?? "", "base64url").toString("utf8")).role ?? ""; } catch {}
  if (role !== "service_role") throw new Error("SUPABASE_SECRET_KEY is an anon key. Use the server-only Secret key or legacy service_role key from Settings > API Keys.");
} else if (!supabaseKey.startsWith("sb_secret_")) {
  throw new Error("SUPABASE_SECRET_KEY must be a server-only sb_secret_ key, not a publishable key.");
}

const source = new Client({ connectionString: databaseUrl });
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

async function upsertInBatches(table, rows, onConflict) {
  for (let i = 0; i < rows.length; i += 250) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + 250), { onConflict });
    if (error) throw new Error(`Could not migrate ${table}: ${error.message}`);
  }
}

try {
  const usersCheck = await supabase.from("users").select("id").limit(0);
  const progressCheck = await supabase.from("user_progress").select("user_id").limit(0);
  if (usersCheck.error || progressCheck.error) {
    throw new Error(`Run supabase/schema.sql in the Supabase SQL Editor first: ${usersCheck.error?.message ?? progressCheck.error?.message}`);
  }

  await source.connect();
  const users = await source.query(`SELECT id, email, display_name, surname, bio, city, website, birth_date,
      learning_goals, password_hash, role, created_at, updated_at FROM users ORDER BY created_at`);
  const progress = await source.query(`SELECT user_id, assignment_id, answer, completed_at, updated_at
      FROM user_progress ORDER BY updated_at`);

  await upsertInBatches("users", users.rows, "id");
  await upsertInBatches("user_progress", progress.rows, "user_id,assignment_id");
  console.log(`Migrated ${users.rowCount} user(s) and ${progress.rowCount} progress row(s) to Supabase.`);
  console.log("The local Docker database was left unchanged as a backup.");
} finally {
  await source.end().catch(() => {});
}
