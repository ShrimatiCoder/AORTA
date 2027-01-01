import React, { useEffect } from 'react';
import { X, Calendar, MapPin, Building, Briefcase, Bookmark, BookmarkCheck, ExternalLink, ShieldAlert, CheckCircle2 } from 'lucide-react';
import type { Opportunity } from '../../types';
import { evaluateDeadline } from '../../utils/date';

interface OpportunityDetailModalProps {
  opportunity: Opportunity | null;
  onClose: () => void;
  onToggleSave: (id: string) => void;
}

export const OpportunityDetailModal: React.FC<OpportunityDetailModalProps> = ({
  opportunity,
  onClose,
  onToggleSave,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!opportunity) return null;

  const deadlineAnalysis = evaluateDeadline(opportunity.deadline);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-opp-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="flex items-start justify-between p-6 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                {opportunity.verificationBadge}
              </span>
              <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                {opportunity.opportunityType}
              </span>
              <span className="text-xs font-medium px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                {opportunity.domain ?? opportunity.sourceName}
              </span>
            </div>
            <h2 id="modal-opp-title" className="text-xl font-bold text-slate-900">
              {opportunity.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
              <span className="flex items-center gap-1 font-medium text-slate-700">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                {opportunity.organization}{opportunity.organizationType && ` (${opportunity.organizationType})`}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {opportunity.location} {opportunity.isRemote && '(Remote Option)'}
              </span>
              <span className="flex items-center gap-1 font-medium text-slate-700">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                {opportunity.stipendOrSalary}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close opportunity details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal content body */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto text-sm text-slate-700">
          {/* Deadline details */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span className="font-medium text-slate-900">Application Deadline:</span>
              <span className="text-slate-700">{deadlineAnalysis.formattedDeadline}</span>
            </div>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                deadlineAnalysis.status === 'expired'
                  ? 'bg-rose-100 text-rose-700'
                  : deadlineAnalysis.status === 'active'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {deadlineAnalysis.relativeNotice}
            </span>
          </div>

          {/* Description */}
          <div>
            <h4 className="font-semibold text-slate-900 mb-2">Role Overview & Responsibilities</h4>
            <p className="whitespace-pre-line break-words text-slate-600 leading-relaxed">{opportunity.description || 'See the source listing for the role description.'}</p>
          </div>

          {/* Eligibility Criteria */}
          <div>
            <h4 className="font-semibold text-slate-900 mb-2">Eligibility Criteria</h4>
            {opportunity.eligibilityCriteria.length === 0 && <p>{opportunity.eligibilitySummary}</p>}
            <ul className="space-y-2">
              {opportunity.eligibilityCriteria.map((criterion, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{criterion}</span>
                </li>
              ))}
            </ul>
          </div>

          {opportunity.skillMatch && <section className="rounded-xl bg-indigo-50 p-4 text-sm space-y-2">
            <h4 className="font-semibold">Profile skill coverage</h4>
            <p>{opportunity.skillMatch.score === undefined ? 'Requirements unavailable: no explicit skill list was found.' : `${opportunity.skillMatch.score}% · ${opportunity.skillMatch.matched.length} of ${opportunity.skillMatch.requirements.length} listed skills recorded`}</p>
            {opportunity.skillMatch.evidence.map(item => <p key={item.skill}><strong>{item.skill}</strong> · {item.sources.join(' · ')}</p>)}
            {opportunity.skillMatch.missing.length > 0 && <p>Not recorded: {opportunity.skillMatch.missing.join(', ')}</p>}
            <p className="text-xs text-slate-600">Based on your profile skills and project technologies. This does not assess proficiency or eligibility. Check the source’s education, dates and other requirements.</p>
          </section>}

          {opportunity.requiredSkills.length > 0 && <div>
            <h4 className="font-semibold text-slate-900 mb-2">Required Skills & Technologies</h4>
            <div className="flex flex-wrap gap-1.5">
              {opportunity.requiredSkills.map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-md border border-slate-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>}

          {/* Source Provenance */}
          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
            <span className="font-medium text-slate-600">Source:</span> {opportunity.sourceName} &bull;{' '}
            <a
              href={opportunity.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline inline-flex items-center gap-0.5"
            >
              Original Listing Link <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Modal actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onToggleSave(opportunity.id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium border transition-colors ${
              opportunity.saved
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {opportunity.saved ? <BookmarkCheck className="w-4 h-4 fill-current" /> : <Bookmark className="w-4 h-4" />}
            {opportunity.saved ? 'Saved for Later' : 'Save for Later'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-200/70 transition-colors"
            >
              Close
            </button>
            <a
              href={opportunity.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-xs"
            >
              Apply via Source <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
