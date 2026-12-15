import React from 'react';
import {
  Sparkles,
  BookmarkCheck,
  Calendar,
  FileCheck2,
  ArrowRight,
  TrendingUp,
  Clock,
  Briefcase,
} from 'lucide-react';
import type { Opportunity, UserProfile, ViewType } from '../../types';
import { evaluateDeadline } from '../../utils/date';
import { OpportunityCard } from '../common/OpportunityCard';

interface OverviewViewProps {
  opportunities: Opportunity[];
  isDemo: boolean;
  userProfile: UserProfile;
  onNavigate: (view: ViewType) => void;
  onToggleSave: (id: string) => void;
  onSelectOpportunity: (opp: Opportunity) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  opportunities,
  isDemo,
  userProfile,
  onNavigate,
  onToggleSave,
  onSelectOpportunity,
}) => {
  // 1. Calculate Profile Completion
  let completedSections = 0;
  const totalSections = 6;
  if (userProfile.fullName && userProfile.email && userProfile.phone) completedSections++;
  if (userProfile.education && userProfile.education.length > 0) completedSections++;
  if (userProfile.skills && userProfile.skills.length >= 3) completedSections++;
  if (userProfile.experience && userProfile.experience.length > 0) completedSections++;
  if (userProfile.projects && userProfile.projects.length > 0) completedSections++;
  if (userProfile.certifications && userProfile.certifications.length > 0) completedSections++;
  const completionPercentage = Math.round((completedSections / totalSections) * 100);

  // 2. Metrics
  const activeOpportunities = opportunities.filter((o) => {
    const analysis = evaluateDeadline(o.deadline);
    return analysis.status === 'active';
  });

  const savedOpportunities = opportunities.filter((o) => o.saved);

  // Upcoming deadlines: active opportunities with non-null daysRemaining sorted ascending
  const upcomingDeadlinesList = activeOpportunities
    .filter((o) => {
      const a = evaluateDeadline(o.deadline);
      return a.daysRemaining !== null;
    })
    .sort((a, b) => {
      const daysA = evaluateDeadline(a.deadline).daysRemaining ?? 999;
      const daysB = evaluateDeadline(b.deadline).daysRemaining ?? 999;
      return daysA - daysB;
    });

  const matchedCount = activeOpportunities.filter((o) => (o.matchScore ?? 0) >= 75).length;
  const upcomingCount = upcomingDeadlinesList.filter((o) => {
    const a = evaluateDeadline(o.deadline);
    return a.daysRemaining !== null && a.daysRemaining <= 30;
  }).length;
  const applicationsTracked = 3; // Illustrative tracked applications for MVP

  // Top recommended opportunities
  const featuredOpportunities = (isDemo
    ? [...activeOpportunities].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    : opportunities.filter((opportunity) => evaluateDeadline(opportunity.deadline).status !== 'expired')
  ).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Welcome Heading & Profile Completion Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              AI Career Assistant &bull; India Early Career
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome back, {userProfile.fullName ? userProfile.fullName.split(' ')[0] : 'Scholar'}!
            </h1>
            <p className="text-xs text-slate-600 mt-1 max-w-xl">
              Browse opportunities across India, save listings, and manage your profile and resumes.
            </p>
          </div>

          {/* Profile Completion Meter */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 min-w-[240px]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700">Profile Completeness</span>
              <span className="font-bold text-indigo-600">{completionPercentage}%</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden mb-2">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              Update your qualifications <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Matched Opportunities */}
        <div
          onClick={() => onNavigate('opportunities')}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:border-indigo-300 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Skills ≥ 75% covered</span>
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{matchedCount}</div>
          <p className="text-[11px] text-slate-500 mt-1">Listed skills recorded in your profile</p>
        </div>

        {/* Saved Opportunities */}
        <div
          onClick={() => onNavigate('saved')}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:border-indigo-300 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Saved for Later</span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <BookmarkCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{savedOpportunities.length}</div>
          <p className="text-[11px] text-slate-500 mt-1">Bookmarked opportunities</p>
        </div>

        {/* Upcoming Deadlines */}
        <div
          onClick={() => onNavigate('opportunities')}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:border-indigo-300 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Upcoming Deadlines</span>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{upcomingCount}</div>
          <p className="text-[11px] text-slate-500 mt-1">Closing within 30 days</p>
        </div>

        {/* Tracked Applications */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Tracked Applications</span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{applicationsTracked}</div>
          <p className="text-[11px] text-slate-500 mt-1">Active application workflows</p>
        </div>
      </div>

      {/* Main Grid: Recommended Opportunities & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recommended Opportunities List (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
                Opportunities for Your Skills
              </h2>
              <p className="text-xs text-slate-500">
                Ranked by listed skill coverage; check eligibility with the issuer
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('opportunities')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              View all ({opportunities.length}) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {featuredOpportunities.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                onToggleSave={onToggleSave}
                onSelect={onSelectOpportunity}
              />
            ))}
          </div>
        </div>

        {/* Right Column: Upcoming Deadlines & Profile Prompt */}
        <div className="space-y-6">
          {/* Upcoming Deadlines Widget */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-amber-600" />
              Upcoming Deadlines
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Sorted chronologically from user local date
            </p>

            <div className="space-y-3">
              {upcomingDeadlinesList.slice(0, 4).map((opp) => {
                const analysis = evaluateDeadline(opp.deadline);
                return (
                  <div
                    key={opp.id}
                    onClick={() => onSelectOpportunity(opp)}
                    className="p-3 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-900 line-clamp-1">{opp.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{opp.organization}</p>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">{analysis.formattedDeadline}</span>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold text-[10px] ${
                          analysis.daysRemaining !== null && analysis.daysRemaining <= 5
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {analysis.relativeNotice}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Skill Improvement / Profile Completion Callout */}
          <div className="bg-gradient-to-br from-indigo-50 to-indigo-100/60 border border-indigo-200/80 rounded-xl p-5">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-indigo-950 mb-1">Optimize Your Match Quality</h4>
                <p className="text-xs text-indigo-900/80 leading-relaxed mb-3">
                  Indian technical roles heavily evaluate hands-on projects and cloud or AI toolchains. Record your skills and project technologies to update your skill coverage.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('skills')}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                  >
                    Run Skill Gap Analysis
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-700 hover:bg-indigo-200/50 transition-colors"
                  >
                    Edit Profile
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
