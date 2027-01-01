import React, { useState } from 'react';
import {
  Settings,
  Bell,
  Shield,
  RotateCcw,
  CheckCircle2,
  Server,
} from 'lucide-react';

interface SettingsViewProps {
  onResetSessionData: () => void;
  isAuthenticated?: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onResetSessionData, isAuthenticated = false }) => {
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [deadlineReminders, setDeadlineReminders] = useState(true);
  const [resetConfirmed, setResetConfirmed] = useState(false);

  const handleReset = () => {
    if (isAuthenticated) return;
    onResetSessionData();
    setResetConfirmed(true);
    setTimeout(() => setResetConfirmed(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-600" />
          Platform Preferences & Settings
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage local display preferences, notification channels, and session controls.
        </p>
      </div>

      {/* Preferences Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-1">
            <Bell className="w-4 h-4 text-indigo-600" />
            Alerts & Deadline Notifications
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Configure how you wish to be notified about closing dates and new opportunities.
          </p>

          <div className="space-y-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-slate-800">Critical Deadline Reminders</p>
                <p className="text-[11px] text-slate-500">
                  Notify when a saved opportunity is within 3 days of expiration.
                </p>
              </div>
              <input
                type="checkbox"
                checked={deadlineReminders}
                onChange={(e) => setDeadlineReminders(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-slate-800">New Verified Match Alerts</p>
                <p className="text-[11px] text-slate-500">
                  Receive recommendations when high-match (&ge; 80%) opportunities are posted.
                </p>
              </div>
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          </div>
        </div>

        {/* Privacy & Guardrails */}
        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-1">
            <Shield className="w-4 h-4 text-emerald-600" />
            Privacy Guardrails & User Control
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            AORTA is designed with strict human-in-the-loop application boundaries.
          </p>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/70 text-xs text-slate-600 space-y-2">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>No Automated Submissions:</strong> AORTA will never submit job applications or contact employers without explicit, case-by-case user approval.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Grounded Resume Generation:</strong> AI tailoring models are barred from synthesizing fake qualifications, unearned degrees, or untrue employers.
              </span>
            </div>
          </div>
        </div>

        {/* System & Architecture Info */}
        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-1">
            <Server className="w-4 h-4 text-indigo-600" />
            System Architecture Information
          </h2>
          <p className="text-xs text-slate-500 mb-3">Runtime environment and milestone versions</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-slate-400 font-medium text-[11px]">Frontend Stack</p>
              <p className="text-slate-800 font-semibold mt-0.5">React 19 + Vite 8</p>
              <p className="text-slate-500 text-[11px]">Tailwind CSS v4</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-slate-400 font-medium text-[11px]">Backend API</p>
              <p className="text-slate-800 font-semibold mt-0.5">Supabase Edge Functions</p>
              <p className="text-slate-500 text-[11px]">Resume text extraction</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-slate-400 font-medium text-[11px]">Database & Auth</p>
              <p className="text-slate-800 font-semibold mt-0.5">Supabase PostgreSQL</p>
              <p className="text-slate-500 text-[11px]">Profiles, bookmarks, and resumes</p>
            </div>
          </div>
        </div>

        {/* Reset Session Data */}
        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-sm font-bold text-rose-700 flex items-center gap-2 mb-1">
            <RotateCcw className="w-4 h-4" />
            Reset Local Session Data
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            {isAuthenticated ? 'Demo reset is unavailable while signed in, to protect your profile.' : 'Reverts demo opportunities, profile edits, and resume entries to their initial state.'}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={isAuthenticated}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
            >
              Reset Session to Demo Defaults
            </button>
            {resetConfirmed && (
              <span className="text-xs font-medium text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Session state reset successfully!
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
