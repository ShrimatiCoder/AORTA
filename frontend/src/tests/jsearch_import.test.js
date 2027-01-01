import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchIndianListings, normalizeListing } from '../../../supabase/functions/import-jsearch/jsearch.ts';

const listing = {
  job_id: 'example-1',
  job_country: 'IN',
  job_title: 'Junior analyst',
  employer_name: 'Example employer',
  job_city: 'Pune',
  job_employment_type: 'Full-time',
  job_apply_link: 'https://example.org/apply',
  job_google_link: 'https://example.org/listing',
  job_posted_at_datetime_utc: '2026-12-02T00:00:00Z',
};
const seenAt = '2026-12-07T00:00:00Z';

test('normalizes India results without inventing deadlines, pay, or verification', () => {
  const row = normalizeListing(listing, false, seenAt);
  assert.equal(row.country_code, 'IN');
  assert.equal(row.opportunity_type, 'Full-time');
  assert.equal(row.provider_listing_id, listing.job_id);
  assert.equal(row.source_url, listing.job_google_link);
  assert.equal(row.application_url, listing.job_apply_link);
  assert.equal(row.compensation_status, 'unknown');
  assert.equal(row.last_seen_at, seenAt);
  assert.equal(Object.hasOwn(row, 'application_deadline'), false);
  assert.equal(Object.hasOwn(row, 'verified_at'), false);
  assert.equal(normalizeListing({ ...listing, job_salary: 'Unpaid' }, true, seenAt).compensation_status, 'unpaid');
  assert.equal(normalizeListing({ ...listing, job_min_salary: 12_000 }, true, seenAt).compensation_status, 'paid');
});

test('ignores foreign or incomplete listings and unsafe application links', () => {
  for (const invalid of [
    { job_country: 'US' },
    { job_country: null },
    { job_id: '' },
    { job_apply_link: 'javascript:alert(1)' },
    { job_apply_link: 'https://example.org@other.example/' },
  ]) {
    assert.equal(normalizeListing({ ...listing, ...invalid }, false, seenAt), null);
  }
});

test('runs one page per India search and deduplicates provider IDs across results', async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    requests.push(url);
    assert.equal(options.headers['x-rapidapi-host'], 'jsearch.p.rapidapi.com');
    return Response.json({ data: { jobs: [listing, { ...listing, job_country: 'US' }] } });
  };
  const result = await fetchIndianListings('fixture', 'rapidapi', fetcher);
  assert.equal(requests.length, 2);
  for (const url of requests) {
    assert.equal(url.pathname, '/search-v2');
    assert.equal(url.searchParams.get('country'), 'in');
    assert.equal(url.searchParams.get('num_pages'), '1');
  }
  assert.ok(requests.some((url) => url.searchParams.get('employment_types') === 'INTERN'));
  assert.equal(result.listings.length, 1);
  assert.equal(result.listings[0].opportunity_type, 'Internship');
  assert.equal(result.skipped, 2);
});

test('surfaces provider rate limits and rejects an unexpected payload', async () => {
  await assert.rejects(fetchIndianListings('fixture', 'direct', async (url, options) => {
    assert.equal(url.origin + url.pathname, 'https://api.openwebninja.com/jsearch/search-v2');
    assert.equal(options.headers['x-api-key'], 'fixture');
    return new Response(null, { status: 429 });
  }), /HTTP 429/);
  await assert.rejects(fetchIndianListings('fixture', 'direct',
    async () => Response.json({ data: {} })), /unexpected response/);
});

test('institute searches keep only internships from matching employers', async () => {
  const result = await fetchIndianListings('fixture', 'rapidapi', async url => {
    assert.equal(url.searchParams.get('employment_types'), 'INTERN');
    assert.match(url.searchParams.get('query'), /National Institute of Technology/);
    return Response.json({ data: { jobs: [listing, { ...listing, employer_name: 'NIT Kurukshetra', job_id: 'nit-1' }] } });
  }, 'nit');
  assert.equal(result.listings.length, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.listings[0].organization, 'NIT Kurukshetra');
});
