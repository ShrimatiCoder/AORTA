import React, { useState } from 'react';
import {
  User,
  GraduationCap,
  Briefcase,
  Code2,
  Award,
  Compass,
  Plus,
  Trash2,
  Info,
} from 'lucide-react';
import type {
  UserProfile,
  EducationEntry,
  ExperienceEntry,
  ProjectEntry,
  CertificationEntry,
} from '../../types';

interface ProfileViewProps {
  userProfile: UserProfile;
  onUpdateProfile: (updated: UserProfile) => void;
  onPersistProfile?: () => Promise<void>;
  isSaving?: boolean;
  saveError?: string | null;
  isAuthenticated?: boolean;
}

interface TagEditorProps {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
}

const TagEditor: React.FC<TagEditorProps> = ({ label, placeholder, items, onChange }) => {
  const [value, setValue] = useState('');
  const add = () => {
    const v = value.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setValue('');
  };
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-slate-800">{label}</h4>
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
          placeholder={placeholder}
          className="flex-1 text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="button"
          onClick={add}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
        >
          Add
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200"
          >
            {item}
            <button
              type="button"
              aria-label={`Remove ${item}`}
              onClick={() => onChange(items.filter((i) => i !== item))}
              className="text-slate-400 hover:text-rose-600"
            >
              &times;
            </button>
          </span>
        ))}
      </div>
    </div>
  );
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  userProfile,
  onUpdateProfile,
  onPersistProfile,
  isSaving = false,
  saveError = null,
  isAuthenticated = false,
}) => {
  const [activeTab, setActiveTab] = useState<
    'basic' | 'education' | 'skills' | 'experience' | 'projects' | 'certifications' | 'preferences'
  >('basic');
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);

  // Form helpers
  const handleBasicChange = (field: keyof UserProfile, value: string) => {
    onUpdateProfile({ ...userProfile, [field]: value });
  };

  const handleSaveClick = async () => {
    if (onPersistProfile) {
      await onPersistProfile();
      setSaveSuccessNotice(true);
      setTimeout(() => setSaveSuccessNotice(false), 3000);
    } else {
      setSaveSuccessNotice(true);
      setTimeout(() => setSaveSuccessNotice(false), 2500);
    }
  };

  // Education Handlers
  const handleAddEducation = () => {
    const newEntry: EducationEntry = {
      id: `edu-${Date.now()}`,
      institution: '',
      degree: 'B.Tech / B.E.',
      fieldOfStudy: '',
      startYear: '2022',
      endYear: '2026',
      grade: '',
    };
    onUpdateProfile({
      ...userProfile,
      education: [...userProfile.education, newEntry],
    });
  };

  const handleUpdateEducation = (id: string, field: keyof EducationEntry, val: string) => {
    const updated = userProfile.education.map((e) => (e.id === id ? { ...e, [field]: val } : e));
    onUpdateProfile({ ...userProfile, education: updated });
  };

  const handleRemoveEducation = (id: string) => {
    onUpdateProfile({
      ...userProfile,
      education: userProfile.education.filter((e) => e.id !== id),
    });
  };

  // Skill Handlers
  const [newSkillInput, setNewSkillInput] = useState('');
  const handleAddSkill = () => {
    if (!newSkillInput.trim()) return;
    if (!userProfile.skills.includes(newSkillInput.trim())) {
      onUpdateProfile({
        ...userProfile,
        skills: [...userProfile.skills, newSkillInput.trim()],
      });
    }
    setNewSkillInput('');
  };

  const handleRemoveSkill = (skill: string) => {
    onUpdateProfile({
      ...userProfile,
      skills: userProfile.skills.filter((s) => s !== skill),
    });
  };

  // Project Handlers
  const handleAddProject = () => {
    const newProj: ProjectEntry = {
      id: `proj-${Date.now()}`,
      title: 'New Engineering Project',
      description: 'Describe problem statement, architectural approach, and impact.',
      technologies: ['React', 'TypeScript'],
    };
    onUpdateProfile({
      ...userProfile,
      projects: [...userProfile.projects, newProj],
    });
  };

  const handleUpdateProject = (id: string, field: keyof ProjectEntry, val: any) => {
    const updated = userProfile.projects.map((p) => (p.id === id ? { ...p, [field]: val } : p));
    onUpdateProfile({ ...userProfile, projects: updated });
  };

  const handleRemoveProject = (id: string) => {
    onUpdateProfile({
      ...userProfile,
      projects: userProfile.projects.filter((p) => p.id !== id),
    });
  };

  // Experience Handlers
  const handleAddExperience = () => {
    const newExp: ExperienceEntry = {
      id: `exp-${Date.now()}`,
      title: 'Software Development Intern',
      company: 'Engineering Organization',
      location: 'Bengaluru, India',
      startDate: '2025-06',
      endDate: '2025-08',
      isCurrent: false,
      description: 'Contributed to microservices, improved API response times, and wrote unit tests.',
    };
    onUpdateProfile({
      ...userProfile,
      experience: [...userProfile.experience, newExp],
    });
  };

  const handleUpdateExperience = (id: string, field: keyof ExperienceEntry, val: any) => {
    const updated = userProfile.experience.map((e) => (e.id === id ? { ...e, [field]: val } : e));
    onUpdateProfile({ ...userProfile, experience: updated });
  };

  const handleRemoveExperience = (id: string) => {
    onUpdateProfile({
      ...userProfile,
      experience: userProfile.experience.filter((e) => e.id !== id),
    });
  };

  // Certification Handlers
  const handleAddCertification = () => {
    const newCert: CertificationEntry = {
      id: `cert-${Date.now()}`,
      name: 'Cloud Practitioner / Security Specialist',
      issuer: 'AWS / Microsoft / Google Cloud',
      issueDate: '2025',
    };
    onUpdateProfile({
      ...userProfile,
      certifications: [...userProfile.certifications, newCert],
    });
  };

  const handleUpdateCertification = (id: string, field: keyof CertificationEntry, val: string) => {
    const updated = userProfile.certifications.map((c) => (c.id === id ? { ...c, [field]: val } : c));
    onUpdateProfile({ ...userProfile, certifications: updated });
  };

  const handleRemoveCertification = (id: string) => {
    onUpdateProfile({
      ...userProfile,
      certifications: userProfile.certifications.filter((c) => c.id !== id),
    });
  };

  // Career Preferences Handlers
  const [prefLocationInput, setPrefLocationInput] = useState('');
  const handleAddPrefLocation = () => {
    if (!prefLocationInput.trim()) return;
    if (!userProfile.preferredLocations.includes(prefLocationInput.trim())) {
      onUpdateProfile({
        ...userProfile,
        preferredLocations: [...userProfile.preferredLocations, prefLocationInput.trim()],
      });
    }
    setPrefLocationInput('');
  };

  const handleRemovePrefLocation = (loc: string) => {
    onUpdateProfile({
      ...userProfile,
      preferredLocations: userProfile.preferredLocations.filter((l) => l !== loc),
    });
  };

  return (
    <div className="space-y-6">
      {/* Session / Supabase Status Notice */}
      <div className={`border rounded-xl p-4 text-xs flex items-start gap-3 shadow-xs ${
        isAuthenticated ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-blue-50 border-blue-200 text-blue-900'
      }`}>
        <Info className={`w-4 h-4 shrink-0 mt-0.5 ${isAuthenticated ? 'text-emerald-600' : 'text-blue-600'}`} />
        <div className="flex-1">
          <p className="font-semibold">{isAuthenticated ? 'Supabase Database Persistence Active' : 'Active Session State Notice'}</p>
          <p className="mt-0.5">
            {isAuthenticated
              ? 'Your profile is securely linked to your Supabase account and stored in PostgreSQL with Row Level Security. All modifications save directly to the cloud.'
              : 'You are currently in temporary demo mode. Changes are interactive across dashboard tabs, but will reset upon page reload unless signed in with Supabase.'}
          </p>
        </div>
      </div>

      {saveError && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-center justify-between">
          <span><strong>Failed to save profile:</strong> {saveError}</span>
          <button
            type="button"
            onClick={handleSaveClick}
            className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold hover:bg-rose-700"
          >
            Retry Save
          </button>
        </div>
      )}

      {/* Profile Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl font-bold shadow-md shadow-indigo-100">
            {userProfile.fullName ? userProfile.fullName[0].toUpperCase() : 'U'}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {userProfile.fullName || 'Candidate Profile'}
            </h1>
            <p className="text-xs text-slate-500">{userProfile.headline || 'Add a professional headline'}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {userProfile.location || 'Location not set'} &bull; {userProfile.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveClick}
          disabled={isSaving}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white transition-colors shadow-xs flex items-center gap-1.5"
        >
          {isSaving ? 'Saving to Database...' : saveSuccessNotice ? 'Profile Saved to Supabase!' : 'Save Profile Changes'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-1 text-xs font-medium text-slate-600">
        <button
          type="button"
          onClick={() => setActiveTab('basic')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'basic' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <User className="w-3.5 h-3.5" /> Contact & Bio
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('education')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'education' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" /> Education ({userProfile.education.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('skills')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'skills' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" /> Skills ({userProfile.skills.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('experience')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'experience' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" /> Experience ({userProfile.experience.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('projects')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'projects' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" /> Projects ({userProfile.projects.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('certifications')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'certifications' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <Award className="w-3.5 h-3.5" /> Certifications ({userProfile.certifications.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('preferences')}
          className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'preferences' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-100'
          }`}
        >
          <Compass className="w-3.5 h-3.5" /> Preferences
        </button>
      </div>

      {/* Tab Panels */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        {/* Basic Tab */}
        {activeTab === 'basic' && (
          <div className="space-y-4 max-w-2xl">
            <h3 className="text-sm font-semibold text-slate-900">Personal & Contact Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={userProfile.fullName}
                  onChange={(e) => handleBasicChange('fullName', e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Headline</label>
                <input
                  type="text"
                  value={userProfile.headline}
                  onChange={(e) => handleBasicChange('headline', e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={userProfile.email}
                  onChange={(e) => handleBasicChange('email', e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={userProfile.phone}
                  onChange={(e) => handleBasicChange('phone', e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Current Location (City, State)</label>
                <input
                  type="text"
                  value={userProfile.location}
                  onChange={(e) => handleBasicChange('location', e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Education Tab */}
        {activeTab === 'education' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Academic Credentials</h3>
                <p className="text-xs text-slate-500">Degree, institution, and graduating year</p>
              </div>
              <button
                type="button"
                onClick={handleAddEducation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Degree
              </button>
            </div>

            {userProfile.education.map((edu) => (
              <div key={edu.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Educational Record</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveEducation(edu.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Institution / University</label>
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) => handleUpdateEducation(edu.id, 'institution', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                      placeholder="e.g. National Institute of Technology"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Degree Level</label>
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => handleUpdateEducation(edu.id, 'degree', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Field of Study</label>
                    <input
                      type="text"
                      value={edu.fieldOfStudy}
                      onChange={(e) => handleUpdateEducation(edu.id, 'fieldOfStudy', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                      placeholder="Computer Science & Engineering"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Start & Graduation Year</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={edu.startYear}
                        onChange={(e) => handleUpdateEducation(edu.id, 'startYear', e.target.value)}
                        className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                      />
                      <span className="text-slate-400">-</span>
                      <input
                        type="text"
                        value={edu.endYear}
                        onChange={(e) => handleUpdateEducation(edu.id, 'endYear', e.target.value)}
                        className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">CGPA or Aggregate %</label>
                    <input
                      type="text"
                      value={edu.grade}
                      onChange={(e) => handleUpdateEducation(edu.id, 'grade', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                      placeholder="8.5 CGPA / 85%"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Skills Tab */}
        {activeTab === 'skills' && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-sm font-semibold text-slate-900">Technical & Professional Competencies</h3>
            <p className="text-xs text-slate-500">
              Used to compute opportunity matching percentages and skill gap evaluations.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSkillInput}
                onChange={(e) => setNewSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                placeholder="Add skill (e.g. Docker, Python, PyTorch)..."
                className="flex-1 text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
              >
                Add Skill
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {userProfile.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <TagEditor
                label="Soft skills"
                placeholder="Add soft skill (e.g. Leadership, Communication)..."
                items={userProfile.softSkills}
                onChange={(softSkills) => onUpdateProfile({ ...userProfile, softSkills })}
              />
            </div>
          </div>
        )}

        {/* Experience Tab */}
        {activeTab === 'experience' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Work Experience & Internships</h3>
                <p className="text-xs text-slate-500">Past internships, research assistantships, or roles</p>
              </div>
              <button
                type="button"
                onClick={handleAddExperience}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Experience
              </button>
            </div>

            {userProfile.experience.map((exp) => (
              <div key={exp.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Role Entry</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExperience(exp.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Role Title</label>
                    <input
                      type="text"
                      value={exp.title}
                      onChange={(e) => handleUpdateExperience(exp.id, 'title', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Company / Organization</label>
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) => handleUpdateExperience(exp.id, 'company', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Key Contributions & Responsibilities</label>
                    <textarea
                      rows={2}
                      value={exp.description}
                      onChange={(e) => handleUpdateExperience(exp.id, 'description', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Projects Tab */}
        {activeTab === 'projects' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Technical Projects</h3>
                <p className="text-xs text-slate-500">Major academic, hackathon, or open-source builds</p>
              </div>
              <button
                type="button"
                onClick={handleAddProject}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>

            {userProfile.projects.map((proj) => (
              <div key={proj.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Project Item</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveProject(proj.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Project Title</label>
                    <input
                      type="text"
                      value={proj.title}
                      onChange={(e) => handleUpdateProject(proj.id, 'title', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Repository / Live Link</label>
                    <input
                      type="url"
                      value={proj.link || ''}
                      onChange={(e) => handleUpdateProject(proj.id, 'link', e.target.value)}
                      placeholder="https://github.com/..."
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Project Overview & Results</label>
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) => handleUpdateProject(proj.id, 'description', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Certifications Tab */}
        {activeTab === 'certifications' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Certifications & Licenses</h3>
                <p className="text-xs text-slate-500">Verified credentials from accredited platforms</p>
              </div>
              <button
                type="button"
                onClick={handleAddCertification}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Certification
              </button>
            </div>

            {userProfile.certifications.map((cert) => (
              <div key={cert.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Credential</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCertification(cert.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Certificate Name</label>
                    <input
                      type="text"
                      value={cert.name}
                      onChange={(e) => handleUpdateCertification(cert.id, 'name', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Issuing Organization</label>
                    <input
                      type="text"
                      value={cert.issuer}
                      onChange={(e) => handleUpdateCertification(cert.id, 'issuer', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Year of Issue</label>
                    <input
                      type="text"
                      value={cert.issueDate}
                      onChange={(e) => handleUpdateCertification(cert.id, 'issueDate', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Preferences Tab */}
        {activeTab === 'preferences' && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-sm font-semibold text-slate-900">Career Interests & Preferred Locations</h3>
            <p className="text-xs text-slate-500">
              Target cities across India for internship or full-time placement matching.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={prefLocationInput}
                onChange={(e) => setPrefLocationInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddPrefLocation())}
                placeholder="Add preferred location (e.g. Bengaluru, Pune, Delhi NCR)..."
                className="flex-1 text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddPrefLocation}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
              >
                Add City
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {userProfile.preferredLocations.map((loc) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-800 border border-indigo-200"
                >
                  {loc}
                  <button
                    type="button"
                    onClick={() => handleRemovePrefLocation(loc)}
                    className="text-indigo-400 hover:text-rose-600"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-5">
              <TagEditor
                label="Preferred domains"
                placeholder="Add domain (e.g. Data Science & AI, Cybersecurity)..."
                items={userProfile.careerInterests}
                onChange={(careerInterests) => onUpdateProfile({ ...userProfile, careerInterests })}
              />
              <TagEditor
                label="Achievements"
                placeholder="Add achievement (e.g. Smart India Hackathon finalist)..."
                items={userProfile.achievements}
                onChange={(achievements) => onUpdateProfile({ ...userProfile, achievements })}
              />
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-800">Career goals</h4>
                <textarea
                  value={userProfile.careerGoals}
                  onChange={(e) => onUpdateProfile({ ...userProfile, careerGoals: e.target.value })}
                  rows={3}
                  placeholder="What do you want to do in the next 1-3 years?"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
