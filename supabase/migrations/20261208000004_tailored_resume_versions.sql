create table public.tailored_resume_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  resume_id uuid references public.resumes(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  source_name text not null check (length(trim(source_name)) > 0),
  target_name text not null check (length(trim(target_name)) > 0),
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);
create index tailored_versions_owner_date on public.tailored_resume_versions(user_id, created_at desc);
alter table public.tailored_resume_versions enable row level security;
revoke all on public.tailored_resume_versions from public, anon, authenticated;
grant select on public.tailored_resume_versions to authenticated;
grant insert (id,resume_id,opportunity_id,source_name,target_name,body) on public.tailored_resume_versions to authenticated;
create policy "Read own tailored versions" on public.tailored_resume_versions
for select to authenticated using (user_id = (select auth.uid()));
create policy "Save own reviewed version" on public.tailored_resume_versions
for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = (select auth.uid())
    and not r.is_demo_data and r.extraction_status = 'completed')
  and exists (select 1 from public.opportunities o where o.id = opportunity_id
    and (o.opportunity_type <> 'Internship' or o.verified_at is not null))
);
