import { useState, useEffect, useRef, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ViewType, Opportunity, UserProfile, ResumeEntry, ResumeOperationResult } from './types';
import { INITIAL_OPPORTUNITIES } from './data/mockOpportunities';
import { evaluateDeadline } from './utils/date';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  fetchUserProfile,
  persistUserProfile,
  fetchSavedOpportunityIds,
  persistSaveOpportunity,
  persistUnsaveOpportunity,
} from './services/supabaseService';
import { listResumes, uploadResume, deleteResume } from './services/resumeService';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { OpportunityDetailModal } from './components/common/OpportunityDetailModal';
import { OverviewView } from './components/views/OverviewView';
import { OpportunitiesView } from './components/views/OpportunitiesView';
import { ProfileView } from './components/views/ProfileView';
import { ResumesView } from './components/views/ResumesView';
import { SkillGapView } from './components/views/SkillGapView';
import { SettingsView } from './components/views/SettingsView';

const DEMO_DEFAULT_PROFILE: UserProfile = {
  fullName: 'Aarav Sharma',
  headline: 'Final Year B.Tech Computer Science | Full-Stack & Systems Enthusiast',
  email: 'aarav.sharma@example.ac.in',
  phone: '+91 98765 43210',
  location: 'Bengaluru, Karnataka',
  preferredLocations: ['Bengaluru', 'Hyderabad', 'Pune', 'Remote'],
  careerInterests: ['Software Engineering', 'Cloud & Distributed Systems', 'Data Science & AI'],
  softSkills: ['Communication', 'Teamwork'],
  achievements: [],
  careerGoals: '',
  skills: [
    'Python',
    'Java',
    'React',
    'TypeScript',
    'SQL',
    'Git',
    'Data Structures',
    'PostgreSQL',
    'Linux',
  ],
  education: [
    {
      id: 'edu-1',
      institution: 'National Institute of Technology Karnataka (NITK), Surathkal',
      degree: 'B.Tech in Computer Science and Engineering',
      fieldOfStudy: 'Computer Science & Engineering',
      startYear: '2022',
      endYear: '2026',
      grade: '8.65 CGPA',
    },
  ],
  experience: [
    {
      id: 'exp-1',
      title: 'Backend Engineering Intern',
      company: 'Zenith Logistics Cloud Solutions',
      location: 'Bengaluru, India',
      startDate: '2025-05',
      endDate: '2025-07',
      isCurrent: false,
      description:
        'Developed REST endpoints with FastAPI and PostgreSQL. Implemented caching layers that reduced API p95 latency by 28%.',
    },
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'Distributed Task Queue Engine',
      description:
        'A lightweight asynchronous background job runner built with Python, Redis, and WebSockets for monitoring task completion.',
      technologies: ['Python', 'Redis', 'FastAPI', 'Docker'],
      link: 'https://github.com/example/task-queue',
    },
  ],
  certifications: [
    {
      id: 'cert-1',
      name: 'AWS Certified Cloud Practitioner',
      issuer: 'Amazon Web Services',
      issueDate: '2025',
    },
  ],
};

const INITIAL_RESUMES: ResumeEntry[] = [
  {
    id: 'res-init-1',
    title: 'Aarav_Sharma_Master_Resume_2026',
    fileName: 'Aarav_Sharma_Master_Resume_2026.pdf',
    fileSizeFormatted: '184 KB',
    uploadedAt: '20 Oct 2026',
    targetRole: 'Software Engineer & Systems',
    isPrimary: true,
    tailoredVersionCount: 2,
  },
];

export function App() {
  // Navigation & Core States
  const [currentView, setCurrentView] = useState<ViewType>('overview');
  const [opportunities, setOpportunities] = useState<Opportunity[]>(INITIAL_OPPORTUNITIES);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEMO_DEFAULT_PROFILE);
  const [resumes, setResumes] = useState<ResumeEntry[]>([]);
  const [resumeLoading, setResumeLoading] = useState<boolean>(false);
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Supabase Auth & Session State
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [demoBypass, setDemoBypass] = useState<boolean>(false);

  // Persistence status
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'error' | 'local'>('local');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [asyncErrorMessage, setAsyncErrorMessage] = useState<string | null>(null);

  // Active user ID ref to guard against stale async callbacks
  const activeUserIdRef = useRef<string | null>(null);

  // Synchronize authenticated data
  const loadUserData = useCallback(async (userId: string, userEmail?: string) => {
    activeUserIdRef.current = userId;
    setSyncStatus('saving');

    try {
      // 1. Fetch user profile
      const profileRes = await fetchUserProfile(userId, userEmail);
      if (activeUserIdRef.current !== userId) return; // Stale check

      if (profileRes.error) {
        setAsyncErrorMessage(`Failed to load profile: ${profileRes.error}`);
        setSyncStatus('error');
      } else if (profileRes.data) {
        setUserProfile(profileRes.data);
      }

      // 2. Fetch saved opportunities
      const savedRes = await fetchSavedOpportunityIds(userId);
      if (activeUserIdRef.current !== userId) return; // Stale check

      if (savedRes.error) {
        setAsyncErrorMessage(`Failed to load saved items: ${savedRes.error}`);
        setSyncStatus('error');
      } else if (savedRes.data) {
        const savedIds = new Set(savedRes.data);
        setOpportunities((prev) =>
          prev.map((opp) => ({
            ...opp,
            saved: savedIds.has(opp.id),
          }))
        );
        setSyncStatus('synced');
      }
    } catch (err: any) {
      if (activeUserIdRef.current === userId) {
        setAsyncErrorMessage(err?.message || 'Failed to sync with Supabase');
        setSyncStatus('error');
      }
    }
  }, []);

  // Initialize Supabase Auth Session
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return;
    }

    let isMounted = true;

    // 1. Restore active session
    supabase.auth
      .getSession()
      .then(({ data: { session: existingSession } }) => {
        if (!isMounted) return;
        setSession(existingSession);
        if (existingSession?.user) {
          loadUserData(existingSession.user.id, existingSession.user.email);
        } else {
          setSyncStatus('local');
        }
        setAuthLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        setAsyncErrorMessage(err?.message || 'Failed to initialize session');
        setAuthLoading(false);
      });

    // 2. Subscribe to auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!isMounted) return;
      setSession(newSession);

      if (newSession?.user) {
        loadUserData(newSession.user.id, newSession.user.email);
      } else {
        activeUserIdRef.current = null;
        setSyncStatus('local');
        // Reset to initial demo profile on sign out
        setUserProfile(DEMO_DEFAULT_PROFILE);
        setOpportunities(INITIAL_OPPORTUNITIES);
        setResumes([]);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserData]);

  // Sign out handler
  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setDemoBypass(false);
    activeUserIdRef.current = null;
    setUserProfile(DEMO_DEFAULT_PROFILE);
    setOpportunities(INITIAL_OPPORTUNITIES);
    setResumes([]);
    setSyncStatus('local');
  };

  // Toggle Save Opportunity handler with persistence
  const handleToggleSave = async (oppId: string) => {
    const oppToToggle = opportunities.find((o) => o.id === oppId);
    if (!oppToToggle) return;

    const nextSavedState = !oppToToggle.saved;

    // Optimistic UI update
    setOpportunities((prev) =>
      prev.map((opp) => (opp.id === oppId ? { ...opp, saved: nextSavedState } : opp))
    );

    setSelectedOpportunity((prev) => {
      if (prev && prev.id === oppId) {
        return { ...prev, saved: nextSavedState };
      }
      return prev;
    });

    // Persist to Supabase if authenticated
    if (session?.user && activeUserIdRef.current) {
      setSyncStatus('saving');
      const targetUserId = activeUserIdRef.current;

      const res = nextSavedState
        ? await persistSaveOpportunity(targetUserId, oppToToggle)
        : await persistUnsaveOpportunity(targetUserId, oppId);

      // Stale check
      if (activeUserIdRef.current !== targetUserId) return;

      if (!res.success) {
        setAsyncErrorMessage(`Failed to update saved opportunity: ${res.error}`);
        setSyncStatus('error');
        // Revert on failure
        setOpportunities((prev) =>
          prev.map((opp) => (opp.id === oppId ? { ...opp, saved: !nextSavedState } : opp))
        );
      } else {
        setSyncStatus('synced');
      }
    }
  };

  // Persist Profile handler
  const handlePersistProfile = async () => {
    if (!session?.user || !activeUserIdRef.current) {
      // Local state save
      setSyncStatus('local');
      return;
    }

    setIsSavingProfile(true);
    setProfileSaveError(null);
    setSyncStatus('saving');

    const targetUserId = activeUserIdRef.current;
    const res = await persistUserProfile(targetUserId, userProfile);

    if (activeUserIdRef.current !== targetUserId) return;

    if (!res.success) {
      setProfileSaveError(res.error || 'Failed to save profile');
      setSyncStatus('error');
    } else {
      setSyncStatus('synced');
    }

    setIsSavingProfile(false);
  };

  // Resume handlers
  const loadResumes = useCallback(async (userId: string) => {
    activeUserIdRef.current = userId;
    setResumeLoading(true);
    try {
      const res = await listResumes();
      if (activeUserIdRef.current !== userId) return; // Stale check
      if (res.error) {
        setAsyncErrorMessage(`Failed to load resumes: ${res.error}`);
      } else if (res.data) {
        setResumes(res.data);
      }
    } catch (e: any) {
      if (activeUserIdRef.current === userId) {
        setAsyncErrorMessage(e?.message || 'Failed to load resumes');
      }
    } finally {
      if (activeUserIdRef.current === userId) {
        setResumeLoading(false);
      }
    }
  }, []);

  // Upload new resume file with explicit result contract
  const handleAddResume = async (file: File): Promise<ResumeOperationResult> => {
    if (!session?.user) {
      return { success: false, error: 'Authentication required to upload resumes.' };
    }
    const userId = session.user.id;
    setResumeLoading(true);
    try {
      const uploadRes = await uploadResume(file);
      if (activeUserIdRef.current !== userId) {
        return { success: false, error: 'User session changed during upload.' };
      }

      if (!uploadRes.success) {
        // Do not write to asyncErrorMessage; ResumesView displays the contextual error
        return { success: false, error: uploadRes.error || 'Upload failed' };
      }

      // Refresh list after successful upload
      await loadResumes(userId);
      return { success: true, resumeId: uploadRes.resumeId };
    } catch (err: any) {
      if (activeUserIdRef.current === userId) {
        return { success: false, error: err?.message || 'Upload failed' };
      }
      return { success: false, error: 'Upload cancelled.' };
    } finally {
      if (activeUserIdRef.current === userId) {
        setResumeLoading(false);
      }
    }
  };

  // Delete resume by ID with explicit result contract
  const handleDeleteResume = async (id: string): Promise<ResumeOperationResult> => {
    if (!session?.user) {
      return { success: false, error: 'Authentication required to delete resumes.' };
    }
    const userId = session.user.id;
    setResumeLoading(true);
    try {
      const delRes = await deleteResume(id);
      if (activeUserIdRef.current !== userId) {
        return { success: false, error: 'User session changed during delete.' };
      }

      if (!delRes.success) {
        // Do not write to asyncErrorMessage; ResumesView displays the contextual error
        return { success: false, error: delRes.error || 'Delete failed' };
      }

      // Refresh list after deletion
      await loadResumes(userId);
      return { success: true };
    } catch (err: any) {
      if (activeUserIdRef.current === userId) {
        return { success: false, error: err?.message || 'Delete failed' };
      }
      return { success: false, error: 'Delete cancelled.' };
    } finally {
      if (activeUserIdRef.current === userId) {
        setResumeLoading(false);
      }
    }
  };

  // Set primary resume locally (no backend endpoint yet)
  const handleSetPrimaryResume = (id: string) => {
    setResumes((prev) =>
      prev.map((r) => ({
        ...r,
        isPrimary: r.id === id,
      }))
    );
  };

  // Refresh callback for resumes
  const handleRefreshResumes = useCallback(async () => {
    if (session?.user) {
      await loadResumes(session.user.id);
    }
  }, [session?.user, loadResumes]);

  // Load resumes when session becomes authenticated, and clear immediately on account change/sign-out
  useEffect(() => {
    if (session?.user?.id) {
      setResumes([]);
      loadResumes(session.user.id);
    } else {
      activeUserIdRef.current = null;
      setResumes([]);
    }
  }, [session?.user?.id, loadResumes]);

  // Reset Session
  const handleResetSessionData = () => {
    setOpportunities(INITIAL_OPPORTUNITIES);
    setUserProfile(DEMO_DEFAULT_PROFILE);
    setResumes(INITIAL_RESUMES);
    setSelectedOpportunity(null);
    setSyncStatus(session?.user ? 'synced' : 'local');
  };

  // Metrics for Sidebar Badges
  const savedCount = opportunities.filter((o) => o.saved).length;
  const expiredCount = opportunities.filter((o) => {
    const analysis = evaluateDeadline(o.deadline);
    return analysis.status === 'expired';
  }).length;

  // Render Loading Screen while initial session check is running
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-slate-300">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-medium tracking-wide">Initializing AORTA Session...</p>
      </div>
    );
  }

  // Render AuthScreen if unauthenticated and not explicitly in demo bypass mode
  if (!session && !demoBypass) {
    return <AuthScreen onBypassDemo={() => setDemoBypass(true)} />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      {/* Sidebar Navigation */}
      <Sidebar
        currentView={currentView}
        onSelectView={setCurrentView}
        savedCount={savedCount}
        expiredCount={expiredCount}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <Header
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          userProfile={userProfile}
          currentView={currentView}
          onNavigateToProfile={() => setCurrentView('profile')}
          onSignOut={session ? handleSignOut : undefined}
          isAuthenticated={Boolean(session?.user)}
          syncStatus={syncStatus}
        />

        {/* Global Persistence Async Error Banner */}
        {asyncErrorMessage && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 flex items-center justify-between">
            <span>
              <strong>Database Notice:</strong> {asyncErrorMessage}
            </span>
            <button
              type="button"
              onClick={() => setAsyncErrorMessage(null)}
              className="text-rose-600 hover:text-rose-900 font-bold ml-2"
            >
              &times;
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {currentView === 'overview' && (
            <OverviewView
              opportunities={opportunities}
              userProfile={userProfile}
              onNavigate={setCurrentView}
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'opportunities' && (
            <OpportunitiesView
              opportunities={opportunities}
              mode="all"
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'saved' && (
            <OpportunitiesView
              opportunities={opportunities}
              mode="saved"
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'expired' && (
            <OpportunitiesView
              opportunities={opportunities}
              mode="expired"
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'profile' && (
            <ProfileView
              userProfile={userProfile}
              onUpdateProfile={setUserProfile}
              onPersistProfile={session ? handlePersistProfile : undefined}
              isSaving={isSavingProfile}
              saveError={profileSaveError}
              isAuthenticated={Boolean(session?.user)}
            />
          )}

          {currentView === 'resumes' && (
            <ResumesView
              resumes={resumes}
              onAddResume={handleAddResume}
              onDeleteResume={handleDeleteResume}
              onSetPrimaryResume={handleSetPrimaryResume}
              onRefreshResumes={handleRefreshResumes}
              isLoading={resumeLoading}
            />
          )}

          {currentView === 'skills' && (
            <SkillGapView
              userProfile={userProfile}
              onNavigate={setCurrentView}
            />
          )}

          {currentView === 'settings' && (
            <SettingsView
              onResetSessionData={handleResetSessionData}
            />
          )}
        </main>
      </div>

      {/* Opportunity Detail Modal */}
      <OpportunityDetailModal
        opportunity={selectedOpportunity}
        onClose={() => setSelectedOpportunity(null)}
        onToggleSave={handleToggleSave}
      />
    </div>
  );
}

export default App;
