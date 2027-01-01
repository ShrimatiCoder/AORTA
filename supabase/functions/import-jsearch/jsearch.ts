const generalSearches = [
  { query: 'entry level jobs in India', employmentTypes: 'FULLTIME,PARTTIME,CONTRACTOR', internship: false },
  { query: 'internships in India', employmentTypes: 'INTERN', internship: true },
];

export type SearchScope = 'general' | 'iit' | 'nit';

const instituteSearches = {
  iit: { query: 'Indian Institute of Technology research internship in India', employer: /\bIIT\b|Indian Institute of Technology/i },
  nit: { query: 'National Institute of Technology research internship in India', employer: /\bNIT\b|National Institute of Technology/i },
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function text(value: unknown, max = 300): string {
  return typeof value === 'string' ? value.replaceAll('\u0000', '').trim().slice(0, max) : '';
}

function publicLink(value: unknown): string | null {
  const raw = text(value, 4096);
  try {
    const url = new URL(raw);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    // The provider may omit links or return invalid URLs.
  }
  return null;
}

export function normalizeListing(value: unknown, internship: boolean, seenAt: string) {
  const job = record(value);
  const providerId = text(job.job_id);
  const title = text(job.job_title);
  const organization = text(job.employer_name);
  const country = text(job.job_country).toLowerCase();
  const applicationUrl = publicLink(job.job_apply_link);
  if (!providerId || !title || !organization || !['in', 'india'].includes(country) || !applicationUrl) {
    return null;
  }

  const employment = text(job.job_employment_type).toLowerCase().replace(/[\s_-]/g, '');
  const isInternship = internship || ['intern', 'internship'].includes(employment) ||
    /\b(?:intern|internship)\b/i.test(title);
  const jobTypes: Record<string, string> = { fulltime: 'Full-time', parttime: 'Part-time', contractor: 'Contract', contract: 'Contract' };
  const salary = text(job.job_salary);
  const hasReportedPay = [job.job_min_salary, job.job_max_salary].some(
    (amount) => typeof amount === 'number' && Number.isFinite(amount) && amount > 0,
  );
  const explicitlyUnpaid = /^unpaid(?: internship)?[.!]?$/i.test(salary);
  const compensationStatus = explicitlyUnpaid ? 'unpaid' : hasReportedPay ? 'paid' : 'unknown';
  const posted = Date.parse(text(job.job_posted_at_datetime_utc));

  return {
    provider: 'jsearch',
    provider_listing_id: providerId,
    title,
    organization,
    country_code: 'IN',
    location: text(job.job_location) || [text(job.job_city), text(job.job_state), 'India'].filter(Boolean).join(', '),
    is_remote: job.job_is_remote === true,
    opportunity_type: isInternship ? 'Internship' : (Object.hasOwn(jobTypes, employment) ? jobTypes[employment] : 'Job'),
    description: text(job.job_description, 16_000),
    compensation_text: salary || null,
    compensation_status: compensationStatus,
    posted_at: Number.isFinite(posted) ? new Date(posted).toISOString() : null,
    source_name: text(job.job_publisher) || 'JSearch',
    source_url: publicLink(job.job_google_link) || applicationUrl,
    application_url: applicationUrl,
    last_seen_at: seenAt,
  };
}

export async function fetchIndianListings(
  apiKey: string,
  transport: 'rapidapi' | 'direct',
  fetcher = fetch,
  scope: SearchScope = 'general',
) {
  const seenAt = new Date().toISOString();
  const host = transport === 'rapidapi' ? 'jsearch.p.rapidapi.com' : 'api.openwebninja.com';
  const path = transport === 'rapidapi' ? '/search-v2' : '/jsearch/search-v2';
  const headers: Record<string, string> = transport === 'rapidapi'
    ? { 'x-rapidapi-key': apiKey, 'x-rapidapi-host': host }
    : { 'x-api-key': apiKey };

  const institute = scope === 'general' ? null : instituteSearches[scope];
  const searches = institute ? [{ query: institute.query, employmentTypes: 'INTERN', internship: true }] : generalSearches;
  const batches = [];
  for (const search of searches) {
    if (batches.length) await new Promise(resolve => setTimeout(resolve, 1100));
    const url = new URL(path, `https://${host}`);
    url.search = new URLSearchParams({
      query: search.query,
      country: 'in',
      language: 'en',
      date_posted: 'month',
      num_pages: '1',
      employment_types: search.employmentTypes,
    }).toString();
    const response = await fetcher(url, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(75_000),
    });
    if (response.status === 429) {
      const message = text(record(await response.json().catch(() => ({}))).message);
      const limit = /quota/i.test(message) ? 'quota exceeded' : 'rate limited';
      throw new Error(`JSearch returned HTTP 429 (${limit})`);
    }
    if (!response.ok) throw new Error(`JSearch returned HTTP ${response.status}`);
    const payload = record(await response.json());
    const jobs = record(payload.data).jobs;
    if (!Array.isArray(jobs)) throw new Error('JSearch returned an unexpected response');
    batches.push(jobs.map((job) => normalizeListing(job, search.internship, seenAt)));
  }

  const listings = new Map<string, NonNullable<ReturnType<typeof normalizeListing>>>();
  let skipped = 0;
  for (const listing of batches.flat()) {
    if (listing && (!institute || institute.employer.test(listing.organization))) listings.set(listing.provider_listing_id, listing);
    else skipped += 1;
  }
  return { listings: [...listings.values()], skipped };
}
