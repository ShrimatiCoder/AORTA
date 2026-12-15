import type { Opportunity } from '../types';
import { evaluateDeadline } from './date.ts';

export const facets = ['type', 'host', 'source', 'domain', 'deadline', 'remote', 'stipend', 'fees'] as const;
export type Facet = typeof facets[number];
export type Filters = Record<Facet, string>;
export const emptyFilters: Filters = { type: '', host: '', source: '', domain: '', deadline: '', remote: '', stipend: '', fees: '' };

export const feeLabels = { none: 'No application or registration fee', required: 'Fee-based', unknown: 'Fee unconfirmed' };
export const stipendLabels = { paid: 'Paid', unpaid: 'Unpaid', unknown: 'Stipend unconfirmed' };

export function filterCatalog(opportunities: Opportunity[], mode: string, search: string, filters: Filters) {
  const counts = Object.fromEntries(facets.map(key => [key, new Map<string, number>()])) as Record<Facet, Map<string, number>>;
  const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = opportunities.filter(opp => {
    const status = evaluateDeadline(opp.deadline).status;
    if ((mode === 'saved' && !opp.saved) || (mode === 'expired' && status !== 'expired')) return false;
    const sources = new Set([opp.sourceName]);
    if (/\bIIT\b|Indian Institute of Technology/i.test(opp.organization)) sources.add('IIT');
    if (/\bNIT\b|National Institute of Technology/i.test(opp.organization)) sources.add('NIT');
    if (/^https?:\/\/(?:[\w-]+\.)*(?:gov|nic)\.in(?:\/|$)/i.test(opp.sourceUrl) || opp.organizationType === 'Public Sector / Govt') sources.add('Government');
    if (/linkedin/i.test(opp.sourceName)) sources.add('LinkedIn');
    if (opp.hostCategory) sources.add(opp.hostCategory);
    const values: Record<Facet, string[]> = {
      type: [opp.opportunityType], host: opp.hostCategory ? [opp.hostCategory] : [], source: [...sources], domain: opp.domain ? [opp.domain] : [],
      stipend: opp.opportunityType === 'Internship' ? [opp.compensationStatus ?? 'unknown'] : [],
      fees: opp.opportunityType === 'Internship' ? [opp.applicantFeeStatus ?? 'unknown'] : [],
      deadline: [status], remote: opp.isRemote ? ['remote'] : [],
    };
    const searchable = [opp.title, opp.organization, opp.location, opp.description, ...sources, ...values.type, ...values.domain, ...opp.requiredSkills].join(' ').toLowerCase();
    if (!tokens.every(token => searchable.includes(token))) return false;
    const misses = facets.filter(key => filters[key] && !values[key].includes(filters[key]));
    for (const key of facets) {
      if (misses.some(other => other !== key)) continue;
      for (const value of values[key]) counts[key].set(value, (counts[key].get(value) ?? 0) + 1);
    }
    return misses.length === 0;
  });
  return { results, counts };
}
