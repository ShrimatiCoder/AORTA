create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_listing_id text not null,
  title text not null,
  organization text not null,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  location text not null,
  is_remote boolean not null default false,
  opportunity_type text not null check (
    opportunity_type in ('Full-time', 'Part-time', 'Contract', 'Job', 'Internship', 'Research', 'Fellowship')
  ),
  description text not null default '',
  compensation_text text,
  compensation_status text not null default 'unknown' check (
    compensation_status in ('paid', 'unpaid', 'unknown')
  ),
  application_deadline date,
  posted_at timestamptz,
  source_name text not null,
  source_url text not null check (source_url ~ '^https?://'),
  application_url text not null check (application_url ~ '^https?://'),
  imported_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  verified_at timestamptz,
  unique (provider, provider_listing_id)
);

alter table public.opportunities enable row level security;
revoke all on public.opportunities from public, anon, authenticated;
grant select on public.opportunities to authenticated;
grant select, insert, update on public.opportunities to service_role;

create policy "Authenticated users can read the opportunities catalog"
  on public.opportunities for select to authenticated using (true);
