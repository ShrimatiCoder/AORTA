import test from 'node:test';
import assert from 'node:assert/strict';
import { listedSkills, matchOpportunity, personalizeOpportunities } from '../utils/opportunityMatching.ts';
const profile = { skills: ['JS', 'C++'], projects: [{title: 'Analytics', technologies: ['Postgres']} ] };
const opportunity = {id:'one', requiredSkills: ['JavaScript', 'SQL', 'PostgreSQL', 'javascript'], description: ''};
test('coverage deduplicates aliases, includes project evidence and never treats SQL as PostgreSQL', () => {
  const result = matchOpportunity(opportunity, profile);
  assert.equal(result.score, 67);
  assert.deepEqual(result.matched, ['JavaScript', 'PostgreSQL']);
  assert.deepEqual(result.missing, ['SQL']);
  assert.deepEqual(result.evidence[1].sources, ['Project: Analytics']);
});
test('does not invent requirements from prose or match programming language substrings', () => {
  const prose = {...opportunity, requiredSkills: [], description: 'Work with Java and Python. No C experience required.'};
  assert.equal(matchOpportunity(prose, profile).score, undefined);
  assert.deepEqual(listedSkills(prose), []);
  assert.equal(matchOpportunity({...prose, requiredSkills: ['C', 'Java']}, profile).score, 0);
});
test('reads only labeled skill lists and handles missing profile evidence honestly', () => {
  const row = {...opportunity, requiredSkills: [], description: 'Technical skills: Python, SQL; Git\nEligible: BTech'};
  assert.deepEqual(listedSkills(row), ['Python', 'SQL', 'Git']);
  const result = matchOpportunity(row, {skills: [], projects: []});
  assert.equal(result.score, 0);
  assert.deepEqual(result.missing, ['Python', 'SQL', 'Git']);
});
test('ranking recomputes on profile changes, preserves listing identity and never mutates input', () => {
  const unknown = {id:'unknown', requiredSkills: [], description:''};
  const rows = [unknown, {...opportunity, saved: true}];
  const ranked = personalizeOpportunities(rows, profile);
  assert.equal(ranked[0].id, 'one');
  assert.equal(ranked[0].saved, true);
  assert.equal(ranked[1].matchScore, undefined);
  assert.equal(rows[0].id, 'unknown');
  assert.equal(rows[1].skillMatch, undefined);
  assert.equal(personalizeOpportunities(rows, {skills:['SQL'], projects:[]})[0].matchScore, 33);
});
