import { supabase } from '../lib/supabase';
import type { Opportunity } from '../types';
import type { ServiceResult } from './supabaseService';

type CatalogRow = {
  id: string;
  title: string;
  organization: string;
  host_category: Opportunity['hostCategory'] | null;
  location: string;
  is_remote: boolean;
  opportunity_type: Opportunity['opportunityType'];
  compensation_text: string | null;
  compensation_status: 'paid' | 'unpaid' | 'unknown';
  applicant_fee_status: NonNullable<Opportunity['applicantFeeStatus']>;
  application_deadline: string | null;
  description: string;
  source_name: string;
  source_url: string;
  application_url: string;
  verified_at: string | null;
  posted_at: string | null;
  imported_at: string;
};

function stipendStatus(row: CatalogRow) {
  if (row.compensation_status !== 'unknown' || row.opportunity_type !== 'Internship') return row.compensation_status;
  // Only use explicit, standalone stipend statements from the listing.
  const lines = row.description.split(/\r?\n/).map(line => line.trim().replace(/^[•*-]\s*/, ''));
  if (lines.some(line => /^stipend:\s*unpaid[.!]?$/i.test(line))) return 'unpaid';
  if (lines.some(line => /^type:\s*paid internship[.!]?$/i.test(line) || /^stipend(?: of|:)\s*₹[1-9][\d,]*(?: per month|\/month)[.!]?$/i.test(line))) return 'paid';
  return 'unknown';
}

export async function fetchOpportunities(): Promise<ServiceResult<Opportunity[]>> {
  if (!supabase) return { data: null, error: 'Supabase client is not configured' };

  const rows: CatalogRow[] = [];
  const pageSize = 100;
  let afterId: string | undefined;
  for (;;) {
    let query = supabase.from('opportunities').select(
      'id,title,organization,host_category,location,is_remote,opportunity_type,compensation_text,compensation_status,applicant_fee_status,application_deadline,description,source_name,source_url,application_url,verified_at,posted_at,imported_at',
    ).or('opportunity_type.neq.Internship,verified_at.not.is.null').order('id').limit(pageSize);
    if (afterId) query = query.gt('id', afterId);
    const { data, error } = await query;
    if (error) return { data: null, error: error.message };
    rows.push(...data);
    if (data.length < pageSize) break;
    afterId = data[data.length - 1].id;
  }

  rows.sort((a, b) =>
    Date.parse(b.posted_at ?? b.imported_at) - Date.parse(a.posted_at ?? a.imported_at),
  );
  return {
    data: rows.map((row) => {
      const pay = stipendStatus(row);
      return {
        id: row.id,
        title: row.title,
        organization: row.organization,
        hostCategory: row.host_category ?? undefined,
        location: row.location,
        isRemote: row.is_remote,
        opportunityType: row.opportunity_type,
        compensationStatus: pay,
        applicantFeeStatus: row.applicant_fee_status,
        stipendOrSalary: row.compensation_text ?? (pay === 'unpaid' ? 'Unpaid' : pay === 'paid' ? 'Paid · see listing' : 'Pay not listed'),
        deadline: row.application_deadline,
        description: row.description,
        sourceName: row.source_name,
        sourceUrl: row.source_url,
        applicationUrl: row.application_url,
        verificationBadge: row.verified_at ? 'Source verified' : 'Imported — unverified',
        eligibilitySummary: 'See the source listing for requirements.',
        eligibilityCriteria: [],
        requiredSkills: [],
        saved: false,
      };
    }),
    error: null,
  };
}
