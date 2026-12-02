-- Run in Supabase Dashboard → SQL Editor to add shared course editing.
create table if not exists public.course_content (
  id text primary key,
  content jsonb not null,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.course_content enable row level security;
revoke all on table public.course_content from anon, authenticated;
grant select, insert, update, delete on table public.course_content to service_role;
notify pgrst, 'reload schema';
