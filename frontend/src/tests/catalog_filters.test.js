import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyFilters, filterCatalog } from '../utils/catalogFilters.ts';

const row = { title: 'Research internship', organization: 'NIT Kurukshetra', location: 'India',
  sourceName: 'NIT Kurukshetra', sourceUrl: 'https://nitkkr.ac.in', opportunityType: 'Internship',
  description: 'Information security', requiredSkills: [], deadline: '2099-12-10', isRemote: false };
const jobs = [row, { ...row, title: 'Engineer', organization: 'Firm', opportunityType: 'Job',
  sourceName: 'LinkedIn', sourceUrl: 'https://linkedin.com', deadline: null, isRemote: true }];
test('shows only available options for intersecting filters and keeps unknown deadlines distinct', () => {
  const { results, counts } = filterCatalog(jobs, 'all', '', { ...emptyFilters, source: 'NIT' });
  assert.deepEqual(results, [row]);
  assert.deepEqual([...counts.type], [['Internship', 1]]);
  assert.deepEqual([...counts.deadline], [['active', 1]]);
  assert.equal(counts.domain.size, 0);
  assert.equal(counts.remote.size, 0);
  assert.equal(filterCatalog(jobs, 'all', 'nit security', emptyFilters).results.length, 1);
  assert.equal(filterCatalog(jobs, 'all', '', { ...emptyFilters, deadline: 'deadline-unavailable' }).results.length, 1);
});

test('stipend and applicant fee filters intersect independently with institute source', () => {
  const free = { ...row, compensationStatus: 'unpaid', applicantFeeStatus: 'none' };
  const paid = { ...row, compensationStatus: 'paid', applicantFeeStatus: 'required' };
  const listings = [free, paid, row, jobs[1]];
  const run = filters => filterCatalog(listings, 'all', '', { ...emptyFilters, ...filters });
  assert.deepEqual(run({ source: 'NIT', fees: 'none' }).results, [free]);
  assert.deepEqual(run({ stipend: 'paid', fees: 'required' }).results, [paid]);
  assert.deepEqual(run({ fees: 'unknown' }).results, [row]);
  assert.equal(run({ fees: 'none', stipend: 'paid' }).results.length, 0);
});
