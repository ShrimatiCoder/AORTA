import { useState } from 'react';
import type { Opportunity, UserProfile, ViewType } from '../../types';
import { analyzeResumeFit } from '../../utils/resumeTailoring';
import { matchOpportunity, normalizeSkill } from '../../utils/opportunityMatching';
import { evaluateDeadline } from '../../utils/date';

interface SkillGapViewProps {
  userProfile: UserProfile;
  opportunities: Opportunity[];
  onNavigate: (view: ViewType) => void;
}

export function SkillGapView({ userProfile, opportunities, onNavigate }: SkillGapViewProps) {
  const [selectedId, setSelectedId] = useState('');
  const available = opportunities.filter(o => evaluateDeadline(o.deadline).status !== 'expired');
  const target = available.find(o => o.id === selectedId) ?? available[0];
  const match = target ? matchOpportunity(target, userProfile) : null;
  const posting = target ? analyzeResumeFit('', target.description, target.requiredSkills) : null;
  const listed = new Set(match?.requirements.map(normalizeSkill));
  const extra = posting?.evidence.filter(item => !item.suggested && !listed.has(normalizeSkill(item.skill))) ?? [];
  const profileSkills = new Set([...userProfile.skills, ...userProfile.projects.flatMap(project => project.technologies)].map(normalizeSkill));

  return <div className="space-y-6">
    <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Your Opportunity Skill Gaps</h1>
      <p className="text-sm text-slate-600">Compare a listing’s declared skills with your profile skills and project technologies. Coverage measures recorded skills, not proficiency, eligibility or likelihood of selection. Demo mode uses the sample profile.</p>
      <label className="block text-sm font-semibold">Target opportunity
        <select className="mt-2 block w-full rounded-lg border border-slate-300 p-2 font-normal" value={target?.id ?? ''}
          onChange={event => setSelectedId(event.target.value)} disabled={!available.length}>
          {!available.length && <option value="">No opportunities available</option>}
          {available.map(o => <option key={o.id} value={o.id}>{o.title} · {o.organization}{!o.deadline ? ' · Deadline unknown' : ''}</option>)}
        </select>
      </label>
      <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => onNavigate('profile')}>Update profile skills and projects</button>
    </section>
    {!target && <p className="rounded-xl border bg-white p-6">Browse opportunities when the catalog is available, then return here to compare skills.</p>}
    {target && match && <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
      <h2 className="text-lg font-bold">{target.title}</h2>
      <p className="text-sm text-slate-600">{target.organization} · {evaluateDeadline(target.deadline).relativeNotice}</p>
      {match.score === undefined ? <p role="status">This listing has no structured skill list for a coverage score. Review the skills mentioned in the posting and confirm the source requirements.</p> : <>
        <p className="text-xl font-bold text-indigo-700">{match.score}% skill coverage · {match.matched.length} of {match.requirements.length} listed skills</p>
        <div className="grid gap-6 md:grid-cols-2">
          <div><h3 className="font-semibold text-emerald-800">Recorded in your profile ({match.matched.length})</h3>
            {match.evidence.length ? <ul className="mt-3 space-y-2 text-sm">{match.evidence.map(item => <li key={item.skill}><strong>{item.skill}</strong><span className="block text-xs text-slate-500">{item.sources.join(' · ')}</span></li>)}</ul> : <p className="mt-3 text-sm">No listed skills are recorded yet.</p>}
          </div>
          <div><h3 className="font-semibold text-amber-800">Not recorded ({match.missing.length})</h3>
            {match.missing.length ? <ul className="mt-3 space-y-2 text-sm">{match.missing.map(skill => <li key={skill}>{skill}</li>)}</ul> : <p className="mt-3 text-sm">All listed skills are recorded. Confirm the issuer’s other requirements before applying.</p>}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          <h3 className="font-semibold">Suggested next step</h3>
          <p className="mt-2">{match.missing.length ? `If you already use ${match.missing.slice(0, 2).join(' or ')}, record that experience accurately in your profile or project technologies. Otherwise, choose one skill to practice in a small project and document what you built.` : 'Review your projects for concrete examples demonstrating these skills, then tailor your resume using that existing evidence.'}</p>
        </div>
      </>}
      {extra.length > 0 && <section className="border-t border-slate-200 pt-4 text-sm">
        <h3 className="font-semibold">Other skills mentioned in the posting</h3>
        <p className="mt-1 text-slate-600">Check the full description to see which of these are required or preferred.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {extra.map(item => <li key={item.skill}><strong>{item.skill}</strong> · {profileSkills.has(normalizeSkill(item.skill)) ? 'Recorded' : 'Not recorded'}</li>)}
        </ul>
      </section>}
      {!!posting?.review.length && <section className="border-t border-slate-200 pt-4 text-sm">
        <h3 className="font-semibold">Requirements to check yourself</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5">{posting.review.map((line, index) => <li key={index}>{line}</li>)}</ul>
      </section>}
      <a className="inline-block text-sm font-semibold text-indigo-700 underline" href={target.sourceUrl} target="_blank" rel="noopener noreferrer">Read source requirements</a>
    </section>}
  </div>;
}
