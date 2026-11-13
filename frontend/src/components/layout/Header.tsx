import React, { useEffect, useState } from 'react';
import { Menu, ShieldAlert, User, Activity, LogOut, Database, Check, RefreshCw } from 'lucide-react';
import type { UserProfile, ViewType } from '../../types';

interface HeaderProps {
  onOpenMobileSidebar: () => void;
  userProfile: UserProfile;
  currentView: ViewType;
  onNavigateToProfile: () => void;
  onSignOut?: () => void;
  isAuthenticated: boolean;
  syncStatus?: 'synced' | 'saving' | 'error' | 'local';
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileSidebar,
  userProfile,
  onNavigateToProfile,
  onSignOut,
  isAuthenticated,
  syncStatus = 'local',
}) => {
  const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null);

  useEffect(() => {
    // Check backend health endpoint
    fetch('http://localhost:8000/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.healthy) {
          setBackendHealthy(true);
        } else {
          setBackendHealthy(false);
        }
      })
      .catch(() => {
        setBackendHealthy(false);
      });
  }, []);

  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
      {/* Demonstration Banner */}
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 text-xs text-amber-900 flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-hidden">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span className="truncate">
            <strong>Demonstration Mode:</strong> All opportunities, deadlines, and match scores are demo fixtures and have not been independently verified.
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 shrink-0 text-[11px] text-amber-800">
          {/* Persistence status indicator */}
          <span className="flex items-center gap-1 font-medium">
            <Database className="w-3 h-3" />
            {syncStatus === 'saving' && (
              <span className="text-indigo-600 flex items-center gap-1">
                <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Saving...
              </span>
            )}
            {syncStatus === 'synced' && (
              <span className="text-emerald-700 flex items-center gap-1">
                <Check className="w-2.5 h-2.5" /> Supabase Synced
              </span>
            )}
            {syncStatus === 'error' && (
              <span className="text-rose-600 font-semibold">Sync Failed</span>
            )}
            {syncStatus === 'local' && <span>Demo Session (Unsaved)</span>}
          </span>

          {backendHealthy !== null && (
            <span className="flex items-center gap-1 font-medium">
              <Activity className="w-3 h-3" />
              API: {backendHealthy ? 'Online (8000)' : 'Offline'}
            </span>
          )}
        </div>
      </div>

      {/* Main Bar */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open sidebar menu"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              AORTA Career Hub
            </h2>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              Automatic Optimized Resume Tailoring & Addressing
            </p>
          </div>
        </div>

        {/* User profile capsule & Sign out action */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onNavigateToProfile}
            className="flex items-center gap-2.5 pl-2.5 pr-3.5 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors text-left"
            title="View and edit profile"
          >
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-semibold">
              <User className="w-4 h-4" />
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-900 leading-tight">
                {userProfile.fullName || userProfile.email || 'Candidate Profile'}
              </p>
              <p className="text-[10px] text-slate-500 leading-tight truncate max-w-[140px]">
                {userProfile.headline || (isAuthenticated ? 'Authenticated Scholar' : 'Demo Candidate')}
              </p>
            </div>
          </button>

          {isAuthenticated && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors flex items-center gap-1.5 text-xs font-medium"
              title="Sign out of AORTA"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
