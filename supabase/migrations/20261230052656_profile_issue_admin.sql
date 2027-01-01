alter table public.profile_issue_reports add column resolved_at timestamptz;
create index profile_issue_reports_created_idx on public.profile_issue_reports (created_at desc, id desc);

create table public.profile_issue_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.profile_issue_admins enable row level security;
revoke all on public.profile_issue_admins from public, anon, authenticated;
grant select on public.profile_issue_admins to authenticated;
grant select, insert, delete on public.profile_issue_admins to service_role;

create policy "Admins can see their own issue access"
on public.profile_issue_admins for select to authenticated
using (user_id = (select auth.uid()));

-- Bind access to the existing host account ID. Changing an email address
-- or registering the address again does not transfer admin access.
insert into public.profile_issue_admins (user_id)
select id from auth.users
where lower(email) = 'doorvi.s.sahu@gmail.com'
  and email_confirmed_at is not null
  and deleted_at is null;

grant select on public.profile_issue_reports to authenticated;
grant update (resolved_at) on public.profile_issue_reports to authenticated;

create policy "Issue admins can read reports"
on public.profile_issue_reports for select to authenticated
using (exists (
  select 1 from public.profile_issue_admins
  where user_id = (select auth.uid())
));

create policy "Issue admins can resolve open reports"
on public.profile_issue_reports for update to authenticated
using (resolved_at is null and exists (
  select 1 from public.profile_issue_admins
  where user_id = (select auth.uid())
))
with check (resolved_at is not null and exists (
  select 1 from public.profile_issue_admins
  where user_id = (select auth.uid())
));

create function public.resolve_profile_issue(report_id uuid)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare resolution timestamptz;
begin
  update public.profile_issue_reports
  set resolved_at = statement_timestamp()
  where id = report_id and resolved_at is null
  returning resolved_at into resolution;

  if resolution is null then
    select resolved_at into resolution
    from public.profile_issue_reports
    where id = report_id;
  end if;

  return resolution;
end;
$$;

revoke all on function public.resolve_profile_issue(uuid) from public, anon, authenticated;
grant execute on function public.resolve_profile_issue(uuid) to authenticated;
