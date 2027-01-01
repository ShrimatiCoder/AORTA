alter table public.opportunities add column host_category text
  check (host_category in ('IIT','NIT','Government','Private company','Other host'));

update public.opportunities set host_category = case
  when provider_listing_id = 'iith-maestro-2027' then 'IIT'
  when provider_listing_id in ('nitkkr-isea-39-2026','nitj-winter-external-2026') then 'NIT'
  when provider_listing_id = 'isl-winter-2026-batch-2' then 'Other host'
  else 'Government' end
where provider in ('institutional','apify') and provider_listing_id in
  ('iith-maestro-2027','nitkkr-isea-39-2026','nitj-winter-external-2026','isl-winter-2026-batch-2',
   'niti-intern-2026-12','moefcc-intern-2027-jan-mar','nicsi-winter-2026');
