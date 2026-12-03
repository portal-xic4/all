create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  expiration_time bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_subscriptions_user_id_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant all on public.push_subscriptions to service_role;

create table public.exam_alarm_jobs (
  user_id uuid not null references auth.users (id) on delete cascade,
  exam_id text not null,
  title text not null,
  room text not null,
  starts_at timestamptz not null,
  remind_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  claimed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, exam_id)
);

create index exam_alarm_jobs_due_idx
  on public.exam_alarm_jobs (remind_at)
  where status in ('pending', 'processing');

alter table public.exam_alarm_jobs enable row level security;
revoke all on public.exam_alarm_jobs from public, anon, authenticated;
grant all on public.exam_alarm_jobs to service_role;

create function public.claim_due_exam_alarm_jobs()
returns setof public.exam_alarm_jobs
language sql
security definer
set search_path = ''
as $$
  with due as (
    select jobs.user_id, jobs.exam_id
    from public.exam_alarm_jobs as jobs
    where jobs.remind_at <= pg_catalog.now()
      and (
        jobs.status = 'pending'
        or (
          jobs.status = 'processing'
          and jobs.claimed_at < pg_catalog.now() - interval '5 minutes'
        )
      )
      and jobs.attempts < 5
    order by jobs.remind_at
    for update skip locked
    limit 100
  )
  update public.exam_alarm_jobs as jobs
  set status = 'processing',
      claimed_at = pg_catalog.now(),
      attempts = jobs.attempts + 1,
      updated_at = pg_catalog.now()
  from due
  where jobs.user_id = due.user_id
    and jobs.exam_id = due.exam_id
  returning jobs.*;
$$;

revoke all on function public.claim_due_exam_alarm_jobs() from public, anon, authenticated;
grant execute on function public.claim_due_exam_alarm_jobs() to service_role;
