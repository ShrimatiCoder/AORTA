import React from 'react';
import {
  LayoutDashboard,
  Compass,
  BookmarkCheck,
  CalendarX2,
  User,
  FileText,
  BarChart3,
  Settings,
  X,
  GraduationCap,
  ClipboardList,
} from 'lucide-react';
import type { ViewType } from '../../types';

interface SidebarProps {
  currentView: ViewType;
  onSelectView: (view: ViewType) => void;
  savedCount: number;
  expiredCount: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  canManageIssues?: boolean;
}

interface NavItem {
  id: ViewType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  savedCount,
  expiredCount,
  isOpenMobile,
  onCloseMobile,
  canManageIssues = false,
}) => {
  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'opportunities', label: 'Opportunities', icon: Compass },
    { id: 'saved', label: 'Saved for Later', icon: BookmarkCheck, badgeCount: savedCount },
    { id: 'expired', label: 'Expired Opportunities', icon: CalendarX2, badgeCount: expiredCount },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'resumes', label: 'My Resumes', icon: FileText },
    { id: 'skills', label: 'Skill Gap Analysis', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];
  if (canManageIssues) navItems.push({ id: 'issue-reports', label: 'Issue Reports', icon: ClipboardList });

  const handleNavClick = (viewId: ViewType) => {
    onSelectView(viewId);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300 w-64 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-indigo-950/50">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
              AORTA
              <span className="text-[10px] font-semibold uppercase bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-1.5 py-0.2 rounded">
                MVP
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 truncate max-w-[150px]">
              Career & Resume AI
            </p>
          </div>
        </div>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation sidebar"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main Navigation">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-3 py-1">
          Career Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-900/40'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badgeCount !== undefined && item.badgeCount > 0 && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    isActive ? 'bg-indigo-700 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info & India Focus */}
      <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
        <div className="p-2.5 rounded-lg bg-slate-800/50 border border-slate-800">
          <p className="font-semibold text-slate-200 text-[11px] mb-1">Target Region: India</p>
          <p className="text-[10px] leading-relaxed text-slate-400">
            Prioritizing official tech & research openings across Indian institutions.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop static sidebar */}
      <aside className="hidden lg:block shrink-0 border-r border-slate-800 h-screen sticky top-0 z-30">
        {navContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isOpenMobile && (
        <div
          role="presentation"
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-xs"
          onClick={onCloseMobile}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`fixed top-0 bottom-0 left-0 z-50 transform transition-transform duration-200 ease-in-out lg:hidden ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navContent}
      </div>
    </>
  );
};
