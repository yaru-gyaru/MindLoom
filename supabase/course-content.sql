-- Run in Supabase Dashboard → SQL Editor to add shared course editing.
create table if not exists public.course_content (
  id text primary key,
  content jsonb not null,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Full snapshots make every course edit visible and recoverable in Table Editor.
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

-- Record the current version once when enabling history for existing courses.
insert into public.course_content_history
  (course_id, course_title, change_type, content, changed_by, changed_at)
select c.id, coalesce(c.content->>'title', c.id), 'updated', c.content, c.updated_by, c.updated_at
from public.course_content c
where not exists (
  select 1 from public.course_content_history h where h.course_id = c.id
);

alter table public.course_content enable row level security;
alter table public.course_content_history enable row level security;
revoke all on table public.course_content from anon, authenticated;
revoke all on table public.course_content_history from anon, authenticated;
grant select, insert, update, delete on table public.course_content to service_role;
grant select, insert, update, delete on table public.course_content_history to service_role;
grant usage, select on sequence public.course_content_history_id_seq to service_role;
notify pgrst, 'reload schema';
