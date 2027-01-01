import React from 'react';
import { Bookmark, BookmarkCheck, Calendar, MapPin, Building, Briefcase, ExternalLink, ShieldAlert, Sparkles } from 'lucide-react';
import type { Opportunity } from '../../types';
import { feeLabels } from '../../utils/catalogFilters';
import { evaluateDeadline } from '../../utils/date';

interface OpportunityCardProps {
  opportunity: Opportunity;
  onToggleSave: (id: string) => void;
  onSelect: (opp: Opportunity) => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  onToggleSave,
  onSelect,
}) => {
  const deadlineAnalysis = evaluateDeadline(opportunity.deadline);

  const getDeadlineBadgeStyle = () => {
    switch (deadlineAnalysis.status) {
      case 'expired':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'active':
        if (deadlineAnalysis.daysRemaining !== null && deadlineAnalysis.daysRemaining <= 3) {
          return 'bg-amber-50 text-amber-700 border-amber-200';
        }
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'deadline-unavailable':
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
      <div>
        {/* Top bar: Demo warning tag & save action */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium tracking-wide uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200"
            >
              <ShieldAlert className="w-3 h-3 text-amber-600" />
              {opportunity.verificationBadge}
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              {opportunity.opportunityType}
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
              {opportunity.domain ?? opportunity.sourceName}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(opportunity.id)}
            aria-label={opportunity.saved ? 'Remove from saved opportunities' : 'Save opportunity for later'}
            className={`p-2 rounded-lg border transition-colors ${
              opportunity.saved
                ? 'bg-indigo-50 border-indigo-200 text-indigo-600 hover:bg-indigo-100'
                : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50'
            }`}
          >
            {opportunity.saved ? <BookmarkCheck className="w-4 h-4 fill-current" /> : <Bookmark className="w-4 h-4" />}
          </button>
        </div>

        {/* Title & Organization */}
        <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-600 line-clamp-1 mb-1">
          {opportunity.title}
        </h3>
        <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 mb-3">
          <span className="flex items-center gap-1 font-medium text-slate-700">
            <Building className="w-3.5 h-3.5 text-slate-400" />
            {opportunity.organization}{opportunity.hostCategory && ` · ${opportunity.hostCategory}`}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {opportunity.location} {opportunity.isRemote && '(Remote Option)'}
          </span>
          <span className="flex items-center gap-1">
            <Briefcase className="w-3.5 h-3.5 text-slate-400" />
            {opportunity.stipendOrSalary}
          </span>
        </div>

        {opportunity.opportunityType === 'Internship' && (
          <p className="mb-3 text-xs text-slate-600">Applicant fees · {feeLabels[opportunity.applicantFeeStatus ?? 'unknown']}</p>
        )}

        {/* Eligibility Snippet */}
        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100 text-xs text-slate-600 mb-3">
          <p className="font-medium text-slate-700 mb-0.5">Eligibility Summary:</p>
          <p className="line-clamp-2">{opportunity.eligibilitySummary}</p>
        </div>

        {/* Required skills preview */}
        <div className="flex flex-wrap gap-1 mb-4">
          {opportunity.requiredSkills.slice(0, 4).map((skill) => (
            <span key={skill} className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
              {skill}
            </span>
          ))}
          {opportunity.requiredSkills.length > 4 && (
            <span className="text-[11px] text-slate-400 px-1 py-0.5">
              +{opportunity.requiredSkills.length - 4} more
            </span>
          )}
        </div>
      </div>

      {/* Footer bar: Deadline, Match Indicator, & Action Buttons */}
      <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs">
          {/* Centralized evaluated deadline badge */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium ${getDeadlineBadgeStyle()}`}>
            <Calendar className="w-3.5 h-3.5" />
            <span>
              {deadlineAnalysis.formattedDeadline}
              {deadlineAnalysis.status !== 'deadline-unavailable' && (
                <span className="ml-1 opacity-80 text-[11px]">({deadlineAnalysis.relativeNotice})</span>
              )}
            </span>
          </div>

          {opportunity.matchScore !== undefined && <div
            className="flex items-center gap-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100"
            title="Percentage of listed skills recorded in your profile and project technologies; eligibility is not assessed"
          >
            <Sparkles className="w-3 h-3 text-indigo-600" />
            {opportunity.matchScore}% skill coverage
          </div>}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect(opportunity)}
            className="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors text-center"
          >
            View Details & Eligibility
          </button>
          <a
            href={opportunity.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
            aria-label={`Open application for ${opportunity.title}`}
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
};
