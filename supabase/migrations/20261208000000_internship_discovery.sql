-- An India-calendar-day reservation prevents concurrent workers from buying two searches.
create table public.internship_discovery_runs (
  run_day date primary key,
  actor_run_id text unique,
  created_at timestamptz not null default now()
);
alter table public.internship_discovery_runs enable row level security;
revoke all on public.internship_discovery_runs from public, anon, authenticated;
grant select, insert, update on public.internship_discovery_runs to service_role;

-- Preserve identifying query parameters (e.g. jobId), drop attribution and sort the rest.
create function public.internship_url_key(link text) returns text
language sql immutable strict set search_path = '' as $$
  with parts as (
    select regexp_match(link, '^https?://([^/?#]+)([^?#]*)(?:\?([^#]*))?(?:#(.*))?$', 'i') as p
  )
  select lower(regexp_replace(p[1], '^www\.', '', 'i')) || rtrim(p[2], '/') ||
    coalesce((select '?' || string_agg(param, '&' order by param)
      from unnest(string_to_array(p[3], '&')) param
      where param <> '' and param !~* '^(utm_[^=]*|fbclid|gclid|trk|trackingId)='), '') ||
    case when p[4] like '/%' then '#' || p[4] else '' end
  from parts
$$;

-- Serialise discovery publishes against other catalog writers. Only this importer takes
-- the table lock; ordinary authenticated readers remain concurrent.
create function public.publish_discovered_internship(
  listing_key text, listing_title text, employer text, place text, details text,
  publisher text, notice_url text, apply_url text, closing_date date, remote_work boolean
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare matched uuid;
begin
  if nullif(btrim(listing_key),'') is null or nullif(btrim(listing_title),'') is null
    or nullif(btrim(employer),'') is null or nullif(btrim(publisher),'') is null
    or notice_url is null or apply_url is null
    or notice_url !~ '^https://[^/@ ]+/' or apply_url !~ '^https://[^/@ ]+/'
    or closing_date < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Invalid or closed internship';
  end if;
  lock table public.opportunities in share row exclusive mode;
  select id into matched from public.opportunities o
  where (o.provider='apify' and o.provider_listing_id=listing_key)
    or (o.country_code='IN' and o.opportunity_type='Internship'
      and (o.application_deadline is null or o.application_deadline >= (now() at time zone 'Asia/Kolkata')::date)
      and (public.internship_url_key(o.application_url)=public.internship_url_key(apply_url)
        or public.internship_url_key(o.source_url)=public.internship_url_key(notice_url)
        or (regexp_replace(lower(o.organization),'[^[:alnum:]]','','g')=regexp_replace(lower(employer),'[^[:alnum:]]','','g')
          and regexp_replace(lower(o.title),'[^[:alnum:]]','','g')=regexp_replace(lower(listing_title),'[^[:alnum:]]','','g'))))
  limit 1;
  if matched is not null then return null; end if;
  insert into public.opportunities(provider,provider_listing_id,title,organization,country_code,location,is_remote,
    opportunity_type,description,source_name,source_url,application_url,application_deadline,verified_at)
  values ('apify',listing_key,listing_title,employer,'IN',place,remote_work,'Internship',details,publisher,
    notice_url,apply_url,closing_date,now()) returning id into matched;
  return matched;
end
$$;
revoke all on function public.publish_discovered_internship(text,text,text,text,text,text,text,text,date,boolean) from public,anon,authenticated;
grant execute on function public.publish_discovered_internship(text,text,text,text,text,text,text,text,date,boolean) to service_role;
