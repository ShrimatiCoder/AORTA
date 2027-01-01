import type { Opportunity, UserProfile } from '../types';

const aliases: Record<string, string> = {
  'js': 'javascript', 'ts': 'typescript', 'react.js': 'react', 'reactjs': 'react',
  'node.js': 'nodejs', 'node js': 'nodejs', 'postgres': 'postgresql',
  'amazon web services': 'aws', 'scikit learn': 'scikit-learn',
};
export function normalizeSkill(skill: string): string {
  const key = skill.trim().toLowerCase().replace(/\s+/g, ' ');
  return aliases[key] ?? key;
}

// Only parse dedicated, single-line skill lists. Prose and eligibility are not requirements.
export function listedSkills(opportunity: Opportunity): string[] {
  const declared = opportunity.requiredSkills.length ? opportunity.requiredSkills :
    opportunity.description.split(/\r?\n/).flatMap(line => {
      const match = line.match(/^\s*(?:[-*•]\s*)?(?:required skills|skills required|technical skills|skills)\s*:\s*(.+)$/i);
      return match ? match[1].split(/[,;|]/).map(s => s.trim()) : [];
    });
  const unique = new Map<string, string>();
  for (const skill of declared) {
    const key = normalizeSkill(skill);
    if (key && !unique.has(key)) unique.set(key, skill.trim());
  }
  return [...unique.values()];
}

export function matchOpportunity(opportunity: Opportunity, profile: UserProfile) {
  const evidence = new Map<string, string[]>();
  const add = (skill: string, source: string) => {
    const key = normalizeSkill(skill);
    if (!key) return;
    evidence.set(key, [...new Set([...(evidence.get(key) ?? []), source])]);
  };
  profile.skills.forEach(skill => add(skill, 'Profile skills'));
  profile.projects.forEach(project => project.technologies.forEach(skill => add(skill, `Project: ${project.title}`)));
  const requirements = listedSkills(opportunity);
  const matched = requirements.filter(skill => evidence.has(normalizeSkill(skill)));
  const missing = requirements.filter(skill => !evidence.has(normalizeSkill(skill)));
  return {
    requirements, matched, missing,
    score: requirements.length ? Math.round(matched.length / requirements.length * 100) : undefined,
    evidence: matched.map(skill => ({ skill, sources: evidence.get(normalizeSkill(skill))! })),
  };
}

export function personalizeOpportunities(opportunities: Opportunity[], profile: UserProfile): Opportunity[] {
  return opportunities.map(opportunity => {
    const skillMatch = matchOpportunity(opportunity, profile);
    return { ...opportunity, requiredSkills: skillMatch.requirements, matchScore: skillMatch.score, skillMatch };
  }).sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
}
