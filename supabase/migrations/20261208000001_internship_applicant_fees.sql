alter table public.opportunities
  add column applicant_fee_status text not null default 'unknown'
  check (applicant_fee_status in ('none', 'required', 'unknown'));

-- Each notice identifies an applicant charge. Living costs are outside this field.
update public.opportunities set applicant_fee_status = 'required'
where provider = 'apify' and provider_listing_id in ('nitj-winter-external-2026', 'isl-winter-2026-batch-2');

update public.opportunities set compensation_status = 'unpaid'
where provider = 'apify' and provider_listing_id = 'isl-winter-2026-batch-2';

comment on column public.opportunities.applicant_fee_status is
  'Required application, registration or mandatory programme fee. Mark none only with affirmative evidence. Excludes optional charges and living costs.';

-- NITI Aayog's internship guidelines explicitly describe this scheme as unpaid.
update public.opportunities set compensation_status = 'unpaid'
where provider = 'institutional' and provider_listing_id = 'niti-intern-2026-12';
