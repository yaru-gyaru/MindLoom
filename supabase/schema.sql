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
  user_id uuid not null references public.users(id) on delete cascade,
  assignment_id text not null,
  answer text not null default '',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, assignment_id)
);

create index if not exists user_progress_user_updated_idx
  on public.user_progress(user_id, updated_at desc);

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

revoke all on table public.users, public.user_progress, public.course_content, public.course_content_history, public.password_reset_tokens from anon, authenticated;
grant select, insert, update, delete on table public.users, public.user_progress, public.course_content, public.course_content_history, public.password_reset_tokens to service_role;
grant usage, select on sequence public.course_content_history_id_seq to service_role;

notify pgrst, 'reload schema';
