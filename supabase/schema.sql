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

-- Shared course content edited by administrators and read by every learner.
create table if not exists public.course_content (
  id text primary key,
  content jsonb not null,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;
alter table public.user_progress enable row level security;
alter table public.course_content enable row level security;

revoke all on table public.users, public.user_progress, public.course_content from anon, authenticated;
grant select, insert, update, delete on table public.users, public.user_progress, public.course_content to service_role;

notify pgrst, 'reload schema';
