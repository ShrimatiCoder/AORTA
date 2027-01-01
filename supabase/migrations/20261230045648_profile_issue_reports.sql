create table public.profile_issue_reports (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  created_at timestamptz not null default now(),
  notified_at timestamptz
);

create index profile_issue_reports_user_created_idx
  on public.profile_issue_reports (user_id, created_at desc);

alter table public.profile_issue_reports enable row level security;
revoke all on public.profile_issue_reports from public, anon, authenticated;
grant select, insert, update on public.profile_issue_reports to service_role;

create function public.save_profile_issue(report_id uuid, reporter_id uuid, message text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(reporter_id::text, 0));

  if exists (
    select 1 from public.profile_issue_reports
    where id = report_id and user_id = reporter_id and description = message
  ) then
    return true;
  end if;

  if (
    select count(*) from public.profile_issue_reports
    where user_id = reporter_id and created_at > now() - interval '1 hour'
  ) >= 5 then
    return false;
  end if;

  insert into public.profile_issue_reports (id, user_id, description)
  values (report_id, reporter_id, message);
  return true;
end;
$$;

revoke all on function public.save_profile_issue(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.save_profile_issue(uuid, uuid, text) to service_role;
