import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  X,
  ShieldAlert,
  Compass,
  BookmarkCheck,
  CalendarX2,
  RotateCcw,
} from 'lucide-react';
import type { Opportunity, OpportunityType, OpportunityDomain } from '../../types';
import { evaluateDeadline } from '../../utils/date';
import { OpportunityCard } from '../common/OpportunityCard';

interface OpportunitiesViewProps {
  opportunities: Opportunity[];
  mode: 'all' | 'saved' | 'expired';
  onToggleSave: (id: string) => void;
  onSelectOpportunity: (opp: Opportunity) => void;
}

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  opportunities,
  mode,
  onToggleSave,
  onSelectOpportunity,
}) => {
  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all'); // 'all', 'active', 'expired', 'unavailable'
  const [remoteOnly, setRemoteOnly] = useState(false);

  // Available options
  const opportunityTypes: OpportunityType[] = ['Full-time', 'Internship', 'Research', 'Fellowship'];
  const opportunityDomains: OpportunityDomain[] = [
    'Software Engineering',
    'Data Science & AI',
    'Cybersecurity',
    'Cloud & DevOps',
    'Product & Design',
    'Hardware & VLSI',
  ];

  // Filtering Logic
  const filteredOpportunities = useMemo(() => {
    return opportunities.filter((opp) => {
      const deadlineAnalysis = evaluateDeadline(opp.deadline);

      // Mode-based pre-filtering
      if (mode === 'saved' && !opp.saved) return false;
      if (mode === 'expired' && deadlineAnalysis.status !== 'expired') return false;

      // Status Filter
      if (selectedStatus !== 'all') {
        if (selectedStatus === 'active' && deadlineAnalysis.status !== 'active') return false;
        if (selectedStatus === 'expired' && deadlineAnalysis.status !== 'expired') return false;
        if (selectedStatus === 'unavailable' && deadlineAnalysis.status !== 'deadline-unavailable') return false;
      }

      // Search Query
      if (searchTerm.trim() !== '') {
        const query = searchTerm.toLowerCase();
        const matchesTitle = opp.title.toLowerCase().includes(query);
        const matchesOrg = opp.organization.toLowerCase().includes(query);
        const matchesLocation = opp.location.toLowerCase().includes(query);
        const matchesSkills = opp.requiredSkills.some((s) => s.toLowerCase().includes(query));
        if (!matchesTitle && !matchesOrg && !matchesLocation && !matchesSkills) {
          return false;
        }
      }

      // Opportunity Type
      if (selectedType !== 'all' && opp.opportunityType !== selectedType) {
        return false;
      }

      // Domain
      if (selectedDomain !== 'all' && opp.domain !== selectedDomain) {
        return false;
      }

      // Remote
      if (remoteOnly && !opp.isRemote) {
        return false;
      }

      return true;
    });
  }, [opportunities, mode, searchTerm, selectedType, selectedDomain, selectedStatus, remoteOnly]);

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    selectedType !== 'all' ||
    selectedDomain !== 'all' ||
    selectedStatus !== 'all' ||
    remoteOnly;

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedType('all');
    setSelectedDomain('all');
    setSelectedStatus('all');
    setRemoteOnly(false);
  };

  const getViewHeader = () => {
    switch (mode) {
      case 'saved':
        return {
          title: 'Saved for Later',
          description: 'Opportunities you have bookmarked for review or future application.',
          icon: BookmarkCheck,
        };
      case 'expired':
        return {
          title: 'Expired Opportunities',
          description: 'Past listings whose verified deadlines have lapsed. Kept for qualification benchmarking.',
          icon: CalendarX2,
        };
      case 'all':
      default:
        return {
          title: 'Explore Opportunities',
          description: 'Verified tech, research, and engineering opportunities across India.',
          icon: Compass,
        };
    }
  };

  const headerInfo = getViewHeader();
  const HeaderIcon = headerInfo.icon;

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <HeaderIcon className="w-5 h-5 text-indigo-600" />
            <h1 className="text-xl font-bold text-slate-900">{headerInfo.title}</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              {filteredOpportunities.length} {filteredOpportunities.length === 1 ? 'listing' : 'listings'}
            </span>
          </div>
          <p className="text-xs text-slate-500">{headerInfo.description}</p>
        </div>

        {/* Mock Data Disclaimer Pill */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs self-start sm:self-auto">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Demo data — not verified against official gazettes</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by role, organization, location, or skill..."
              className="w-full pl-10 pr-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick Remote Toggle */}
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50 text-xs font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(e) => setRemoteOnly(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            Remote Options Only
          </label>
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1 text-xs text-slate-500 font-medium mr-1">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            Filters:
          </div>

          {/* Opportunity Type */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">All Types</option>
            {opportunityTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {/* Domain */}
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">All Domains</option>
            {opportunityDomains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Status (Only relevant in 'all' mode) */}
          {mode === 'all' && (
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="expired">Expired Only</option>
              <option value="unavailable">Deadline Unavailable</option>
            </select>
          )}

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Opportunity Grid */}
      {filteredOpportunities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {filteredOpportunities.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              onToggleSave={onToggleSave}
              onSelect={onSelectOpportunity}
            />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Compass className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            {mode === 'saved'
              ? 'No saved opportunities yet'
              : mode === 'expired'
              ? 'No expired opportunities found'
              : 'No matching opportunities found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {hasActiveFilters
              ? 'Try widening your search terms or clearing selected type and domain filters.'
              : mode === 'saved'
              ? 'Click the bookmark icon on any opportunity card to save it for easy access here.'
              : 'New openings across India will appear here as opportunities are discovered.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              Reset all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
};
