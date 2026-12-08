-- Run in Supabase Dashboard → SQL Editor to add quiz history, activity, and notifications.

create table if not exists public.quiz_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  course_id text not null,
  answers jsonb not null,
  correct_count integer not null check (correct_count >= 0),
  question_count integer not null check (question_count > 0 and correct_count <= question_count),
  score_percent numeric(5,2) not null check (score_percent >= 0 and score_percent <= 100),
  completed_at timestamptz not null default now()
);
create index if not exists quiz_results_user_course_completed_idx on public.quiz_results(user_id, course_id, completed_at desc);

create table if not exists public.learning_activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  activity_type text not null check (activity_type in ('lesson_opened', 'practice_saved', 'lesson_completed', 'quiz_started', 'quiz_completed')),
  course_id text,
  topic_number integer check (topic_number is null or topic_number > 0),
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index if not exists learning_activity_user_occurred_idx on public.learning_activity(user_id, occurred_at desc);
create index if not exists learning_activity_course_occurred_idx on public.learning_activity(course_id, occurred_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null default '',
  href text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_read_created_idx on public.notifications(user_id, read_at, created_at desc);

alter table public.quiz_results enable row level security;
alter table public.learning_activity enable row level security;
alter table public.notifications enable row level security;
revoke all on table public.quiz_results, public.learning_activity, public.notifications from public, anon, authenticated;
grant select, insert, update, delete on table public.quiz_results, public.learning_activity, public.notifications to service_role;
grant usage, select on sequence public.learning_activity_id_seq to service_role;

notify pgrst, 'reload schema';
