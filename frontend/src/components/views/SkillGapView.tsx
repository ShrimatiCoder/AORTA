import React, { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import type { UserProfile, ViewType } from '../../types';

interface SkillGapViewProps {
  userProfile: UserProfile;
  onNavigate: (view: ViewType) => void;
}

export const SkillGapView: React.FC<SkillGapViewProps> = ({ userProfile, onNavigate }) => {
  const [selectedTrack, setSelectedTrack] = useState<'swe' | 'aiml' | 'cloud' | 'security'>('swe');

  const tracks = {
    swe: {
      name: 'Full Stack & Distributed Systems',
      targetKeywords: ['Python', 'Java', 'React', 'TypeScript', 'SQL', 'Git', 'Data Structures', 'Docker', 'System Design'],
      marketContext: 'Dominant demand in Bengaluru, Hyderabad, and Pune technology hubs.',
    },
    aiml: {
      name: 'Data Science & Machine Learning',
      targetKeywords: ['Python', 'PyTorch', 'scikit-learn', 'Linear Algebra', 'SQL', 'FastAPI', 'Data Preprocessing', 'MLOps'],
      marketContext: 'High demand in AI research centers, IISc/IIT research labs, and Indian enterprise analytics teams.',
    },
    cloud: {
      name: 'Cloud & DevOps Engineering',
      targetKeywords: ['Linux', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Bash', 'Networking', 'Terraform'],
      marketContext: 'Key requirement across multi-cloud migration initiatives in tier-1 Indian metros.',
    },
    security: {
      name: 'Cybersecurity & Defense',
      targetKeywords: ['Linux', 'Networking', 'Wireshark', 'Python', 'OWASP', 'SIEM', 'Cryptography'],
      marketContext: 'Expanding requirements across Indian public sector undertakings and banking institutions.',
    },
  };

  const activeTrack = tracks[selectedTrack];

  // Compare userProfile.skills against targetKeywords (case-insensitive)
  const userSkillSet = new Set(userProfile.skills.map((s) => s.toLowerCase()));
  const matchedSkills = activeTrack.targetKeywords.filter((k) => userSkillSet.has(k.toLowerCase()));
  const missingSkills = activeTrack.targetKeywords.filter((k) => !userSkillSet.has(k.toLowerCase()));

  const matchPercentage = Math.round(
    (matchedSkills.length / activeTrack.targetKeywords.length) * 100
  );

  return (
    <div className="space-y-6">
      {/* Transparency Disclaimer */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3 shadow-xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-amber-950">Illustrative Demonstration Notice</p>
          <p className="mt-0.5 text-amber-800">
            This preview compares your active profile skills against standard Indian engineering benchmarks.
            The automated ML/TF-IDF skill-gap extraction model will be integrated with the FastAPI backend in Milestone 4.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            Skill Gap & Competency Analysis
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Evaluate your readiness against real technical requirements from Indian engineering roles.
          </p>
        </div>

        {/* Track selector */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-medium">
          <button
            type="button"
            onClick={() => setSelectedTrack('swe')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              selectedTrack === 'swe' ? 'bg-white text-indigo-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Software Eng
          </button>
          <button
            type="button"
            onClick={() => setSelectedTrack('aiml')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              selectedTrack === 'aiml' ? 'bg-white text-indigo-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AI & Data Science
          </button>
          <button
            type="button"
            onClick={() => setSelectedTrack('cloud')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              selectedTrack === 'cloud' ? 'bg-white text-indigo-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cloud / DevOps
          </button>
          <button
            type="button"
            onClick={() => setSelectedTrack('security')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              selectedTrack === 'security' ? 'bg-white text-indigo-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cybersecurity
          </button>
        </div>
      </div>

      {/* Track Overview Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Score & Context */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Readiness Score
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-4xl font-extrabold text-indigo-600">{matchPercentage}%</span>
              <span className="text-xs text-slate-500">Benchmark Match</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden mt-3">
              <div
                className="bg-indigo-600 h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${matchPercentage}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 mt-4 leading-relaxed">
              <strong>Domain Target:</strong> {activeTrack.name}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{activeTrack.marketContext}</p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="mt-6 w-full py-2 px-3 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center gap-1.5"
          >
            Update Profile Skills <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Matched vs Missing Skills Breakdown */}
        <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          {/* Matched Skills */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Verified In Profile ({matchedSkills.length})
              </h3>
            </div>
            {matchedSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {matchedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                None of the required benchmark skills are currently recorded in your profile.
              </p>
            )}
          </div>

          {/* Missing Skills */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Recommended Skills to Acquire ({missingSkills.length})
              </h3>
            </div>
            {missingSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {missingSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-600 font-medium">
                Outstanding! You have listed all target skills for this benchmark.
              </p>
            )}
          </div>

          {/* Actionable recommendations */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-2">
            <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              Action Plan to Improve Eligibility
            </h4>
            <p className="leading-relaxed">
              Build a portfolio project demonstrating your experience with{' '}
              <strong>{missingSkills.slice(0, 2).join(' and ')}</strong>. Official applicant tracking systems (ATS)
              in India scan for evidence in project descriptions rather than standalone keyword lists.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
