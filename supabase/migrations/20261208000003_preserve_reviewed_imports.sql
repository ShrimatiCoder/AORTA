-- A provider refresh can confirm a sighting but cannot re-verify edited content.
create function public.keep_reviewed_internship_on_refresh()
returns trigger language plpgsql set search_path = '' as $$
declare sighting timestamptz := new.last_seen_at;
begin
  new := old;
  new.last_seen_at := greatest(old.last_seen_at, sighting);
  return new;
end
$$;

create trigger keep_reviewed_internship_on_refresh
before update on public.opportunities
for each row when (old.provider = 'jsearch' and old.opportunity_type = 'Internship'
  and old.verified_at is not null and new.verified_at is not distinct from old.verified_at
  and new.last_seen_at is distinct from old.last_seen_at)
execute function public.keep_reviewed_internship_on_refresh();
