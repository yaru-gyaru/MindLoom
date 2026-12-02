-- Adds server-managed account moderation fields to existing MindLoom users.
alter table public.users add column if not exists is_banned boolean not null default false;
alter table public.users add column if not exists banned_at timestamptz;
alter table public.users add column if not exists banned_by uuid references public.users(id) on delete set null;

notify pgrst, 'reload schema';
