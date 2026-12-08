-- Run this in the Supabase Dashboard → SQL Editor.

create table if not exists public.users (
  id uuid primary key,
  email text not null unique,
  display_name text not null,
  surname text not null default '',
  bio text not null default '',
  city text not null default '',
  website text not null default '',
  birth_date date,
  learning_goals text not null default '',
  password_hash text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_banned boolean not null default false,
  banned_at timestamptz,
  banned_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add profile fields if the users table was created by an earlier schema version.
alter table public.users add column if not exists surname text not null default '';
alter table public.users add column if not exists bio text not null default '';
alter table public.users add column if not exists city text not null default '';
alter table public.users add column if not exists website text not null default '';
alter table public.users add column if not exists birth_date date;
alter table public.users add column if not exists learning_goals text not null default '';
alter table public.users add column if not exists is_banned boolean not null default false;
alter table public.users add column if not exists banned_at timestamptz;
alter table public.users add column if not exists banned_by uuid references public.users(id) on delete set null;

create table if not exists public.user_progress (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  assignment_id text not null,
  course_id text generated always as (split_part(assignment_id, ':', 1)) stored,
  topic_number integer generated always as (
    case when split_part(assignment_id, ':', 2) ~ '^[0-9]{1,4}$'
      then split_part(assignment_id, ':', 2)::integer else null end
  ) stored,
  answer text not null default '',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, assignment_id)
);

-- Keep existing installations compatible with the expanded progress records.
alter table public.user_progress add column if not exists id uuid default gen_random_uuid();
update public.user_progress set id = gen_random_uuid() where id is null;
alter table public.user_progress alter column id set default gen_random_uuid();
alter table public.user_progress alter column id set not null;
alter table public.user_progress add column if not exists course_id text
  generated always as (split_part(assignment_id, ':', 1)) stored;
alter table public.user_progress add column if not exists topic_number integer
  generated always as (
    case when split_part(assignment_id, ':', 2) ~ '^[0-9]{1,4}$'
      then split_part(assignment_id, ':', 2)::integer else null end
  ) stored;
do $$
declare primary_key_name text;
begin
  select conname into primary_key_name
  from pg_constraint
  where conrelid = 'public.user_progress'::regclass and contype = 'p';
  if primary_key_name is not null then
    execute format('alter table public.user_progress drop constraint %I', primary_key_name);
  end if;
  alter table public.user_progress add constraint user_progress_pkey primary key (id);
end $$;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_progress'::regclass and contype = 'u'
      and pg_get_constraintdef(oid) = 'UNIQUE (user_id, assignment_id)'
  ) then
    alter table public.user_progress
      add constraint user_progress_user_assignment_key unique (user_id, assignment_id);
  end if;
end $$;

create index if not exists user_progress_user_updated_idx
  on public.user_progress(user_id, updated_at desc);
create index if not exists user_progress_course_topic_idx
  on public.user_progress(course_id, topic_number);

-- Admin analytics are views over the live account and learning records.
create or replace view public.admin_learning_overview as
select
  count(distinct user_id) filter (where btrim(answer) <> '' and updated_at >= now() - interval '7 days')::integer as active_learners_7d,
  count(distinct user_id) filter (where btrim(answer) <> '' and updated_at >= now() - interval '30 days')::integer as active_learners_30d,
  count(*) filter (where btrim(answer) <> '')::integer as saved_answers,
  count(*) filter (where btrim(answer) <> '' and completed_at is not null)::integer as completed_answers,
  coalesce(round(100.0 * count(*) filter (where btrim(answer) <> '' and completed_at is not null)
    / nullif(count(*) filter (where btrim(answer) <> ''), 0), 1), 0)::numeric as completion_rate
from public.user_progress;

create or replace view public.admin_weekly_registrations as
with weeks as (
  select generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') as week_start
)
select weeks.week_start, count(users.id)::integer as registrations
from weeks left join public.users users
  on users.created_at >= weeks.week_start and users.created_at < weeks.week_start + interval '1 week'
group by weeks.week_start order by weeks.week_start;

create or replace view public.admin_course_activity as
select course_id,
  count(distinct user_id) filter (where btrim(answer) <> '')::integer as learners,
  count(*) filter (where btrim(answer) <> '')::integer as saved_answers,
  count(*) filter (where btrim(answer) <> '' and completed_at is not null)::integer as completed_answers
from public.user_progress group by course_id;

create or replace view public.admin_topic_activity as
select course_id, topic_number,
  count(distinct user_id) filter (where btrim(answer) <> '')::integer as learners,
  count(*) filter (where btrim(answer) <> '')::integer as saved_answers,
  count(*) filter (where btrim(answer) <> '' and completed_at is not null)::integer as completed_answers
from public.user_progress
group by course_id, topic_number;

create table if not exists public.password_reset_tokens (
  token_hash text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists password_reset_tokens_user_created_idx
  on public.password_reset_tokens(user_id, created_at desc);

-- Shared course content edited by administrators and read by every learner.
create table if not exists public.course_content (
  id text primary key,
  content jsonb not null,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Append-only snapshots of administrator edits to shared courses.
create table if not exists public.course_content_history (
  id bigint generated always as identity primary key,
  course_id text not null,
  course_title text not null,
  change_type text not null check (change_type in ('created', 'updated')),
  content jsonb not null,
  changed_by uuid references public.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists course_content_history_course_changed_idx
  on public.course_content_history(course_id, changed_at desc);

-- Quiz attempts, per-user learning activity, and notifications.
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

create or replace function public.record_course_content_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.course_content_history
    (course_id, course_title, change_type, content, changed_by, changed_at)
  values
    (new.id, coalesce(new.content->>'title', new.id),
     case when tg_op = 'INSERT' then 'created' else 'updated' end,
     new.content, new.updated_by, coalesce(new.updated_at, now()));
  return new;
end;
$$;

drop trigger if exists course_content_history_after_change on public.course_content;
create trigger course_content_history_after_change
  after insert or update on public.course_content
  for each row execute function public.record_course_content_history();

insert into public.course_content_history
  (course_id, course_title, change_type, content, changed_by, changed_at)
select c.id, coalesce(c.content->>'title', c.id), 'updated', c.content, c.updated_by, c.updated_at
from public.course_content c
where not exists (
  select 1 from public.course_content_history h where h.course_id = c.id
);

alter table public.users enable row level security;
alter table public.user_progress enable row level security;
alter table public.course_content enable row level security;
alter table public.course_content_history enable row level security;
alter table public.password_reset_tokens enable row level security;
alter table public.quiz_results enable row level security;
alter table public.learning_activity enable row level security;
alter table public.notifications enable row level security;

revoke all on table public.users, public.user_progress, public.course_content, public.course_content_history, public.password_reset_tokens, public.quiz_results, public.learning_activity, public.notifications from anon, authenticated;
revoke all on public.admin_learning_overview, public.admin_weekly_registrations, public.admin_course_activity, public.admin_topic_activity from public, anon, authenticated;
grant select, insert, update, delete on table public.users, public.user_progress, public.course_content, public.course_content_history, public.password_reset_tokens to service_role;
grant select, insert, update, delete on table public.quiz_results, public.learning_activity, public.notifications to service_role;
grant select on public.admin_learning_overview, public.admin_weekly_registrations, public.admin_course_activity, public.admin_topic_activity to service_role;
grant usage, select on sequence public.course_content_history_id_seq to service_role;
grant usage, select on sequence public.learning_activity_id_seq to service_role;

notify pgrst, 'reload schema';
