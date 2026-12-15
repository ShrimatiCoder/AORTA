import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  X,
  Compass,
  BookmarkCheck,
  CalendarX2,
  RotateCcw,
} from 'lucide-react';
import type { Opportunity } from '../../types';
import { emptyFilters, feeLabels, stipendLabels, filterCatalog, type Facet } from '../../utils/catalogFilters';
import { OpportunityCard } from '../common/OpportunityCard';

interface OpportunitiesViewProps {
  opportunities: Opportunity[];
  mode: 'all' | 'saved' | 'expired';
  isLoading?: boolean;
  onToggleSave: (id: string) => void;
  onSelectOpportunity: (opp: Opportunity) => void;
}

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  opportunities,
  mode,
  isLoading = false,
  onToggleSave,
  onSelectOpportunity,
}) => {
  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState(emptyFilters);
  const { results: filteredOpportunities, counts } = useMemo(
    () => filterCatalog(opportunities, mode, searchTerm, filters),
    [opportunities, mode, searchTerm, filters],
  );
  const hasActiveFilters = Boolean(searchTerm.trim() || Object.values(filters).some(Boolean));
  const handleClearFilters = () => {
    setSearchTerm('');
    setFilters(emptyFilters);
  };
  const dropdowns: [Facet, string][] = [
    ['type', 'All types'], ['host', 'Internship host'], ['source', 'All sources'], ['domain', 'All domains'],
    ['stipend', 'Internship stipend'], ['fees', 'Applicant fees'],
  ];
  if (mode === 'all') dropdowns.push(['deadline', 'All deadlines']);
  const deadlineLabels: Record<string, string> = {
    active: 'Deadline today or later', expired: 'Deadline passed', 'deadline-unavailable': 'Deadline unknown',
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
          description: 'Listings with past application deadlines.',
          icon: CalendarX2,
        };
      case 'all':
      default:
        return {
          title: 'Explore Opportunities',
          description: 'Ranked by your recorded coverage of listed skills. Listings without skill requirements appear last; eligibility is not assessed.',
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
              checked={Boolean(filters.remote)}
              disabled={!filters.remote && !counts.remote.size}
              onChange={e => setFilters({ ...filters, remote: e.target.checked ? 'remote' : '' })}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            Remote only ({counts.remote.get('remote') ?? 0})
          </label>
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1 text-xs text-slate-500 font-medium mr-1">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            Filters:
          </div>

          {dropdowns.map(([key, label]) => {
            const options = counts[key];
            const selected = filters[key];
            if (!selected && !options.size) return null;
            const labels: Record<string, string> = key === 'fees' ? feeLabels : key === 'stipend' ? stipendLabels : key === 'deadline' ? deadlineLabels : {};
            const choices = key === 'stipend' || key === 'fees' ? Object.keys(labels) :
              Array.from(new Set([...options.keys(), ...(selected ? [selected] : [])])).sort();
            return (
              <select key={key} aria-label={label} value={selected}
                onChange={event => setFilters({ ...filters, [key]: event.target.value })}
                className="text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <option value="">{label}</option>
                {choices.map(value => (
                  <option key={value} value={value} disabled={!options.has(value) && selected !== value}>
                    {labels[value] ?? value} ({options.get(value) ?? 0})
                  </option>
                ))}
              </select>
            );
          })}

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
            {isLoading ? 'Loading opportunities…' : hasActiveFilters ? 'No matching opportunities found' : mode === 'saved'
              ? 'No saved opportunities yet'
              : mode === 'expired'
              ? 'No expired opportunities found'
              : 'No matching opportunities found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {isLoading ? null : hasActiveFilters
              ? 'Try a broader search or clear your filters.'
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
