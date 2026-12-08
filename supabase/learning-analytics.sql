-- Live admin learning statistics. The application reads these views with its server-only service key.

create or replace view public.admin_learning_overview as
select
  count(distinct user_id) filter (where btrim(answer) <> '' and updated_at >= now() - interval '7 days')::integer as active_learners_7d,
  count(distinct user_id) filter (where btrim(answer) <> '' and updated_at >= now() - interval '30 days')::integer as active_learners_30d,
  count(*) filter (where btrim(answer) <> '')::integer as saved_answers,
  count(*) filter (where btrim(answer) <> '' and completed_at is not null)::integer as completed_answers,
  coalesce(
    round(100.0 * count(*) filter (where btrim(answer) <> '' and completed_at is not null)
      / nullif(count(*) filter (where btrim(answer) <> ''), 0), 1),
    0
  )::numeric as completion_rate
from public.user_progress;

create or replace view public.admin_weekly_registrations as
with weeks as (
  select generate_series(
    date_trunc('week', now()) - interval '11 weeks',
    date_trunc('week', now()),
    interval '1 week'
  ) as week_start
)
select weeks.week_start,
       count(users.id)::integer as registrations
from weeks
left join public.users users
  on users.created_at >= weeks.week_start
 and users.created_at < weeks.week_start + interval '1 week'
group by weeks.week_start
order by weeks.week_start;

create or replace view public.admin_course_activity as
select split_part(assignment_id, ':', 1) as course_id,
       count(distinct user_id) filter (where btrim(answer) <> '')::integer as learners,
       count(*) filter (where btrim(answer) <> '')::integer as saved_answers,
       count(*) filter (where btrim(answer) <> '' and completed_at is not null)::integer as completed_answers
from public.user_progress
group by split_part(assignment_id, ':', 1);

create or replace view public.admin_topic_activity as
select split_part(assignment_id, ':', 1) as course_id,
       nullif(split_part(assignment_id, ':', 2), '')::integer as topic_number,
       count(distinct user_id) filter (where btrim(answer) <> '')::integer as learners,
       count(*) filter (where btrim(answer) <> '')::integer as saved_answers,
       count(*) filter (where btrim(answer) <> '' and completed_at is not null)::integer as completed_answers
from public.user_progress
group by split_part(assignment_id, ':', 1), nullif(split_part(assignment_id, ':', 2), '')::integer;

revoke all on public.admin_learning_overview, public.admin_weekly_registrations,
  public.admin_course_activity, public.admin_topic_activity from public, anon, authenticated;
grant select on public.admin_learning_overview, public.admin_weekly_registrations,
  public.admin_course_activity, public.admin_topic_activity to service_role;

notify pgrst, 'reload schema';
