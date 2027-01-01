import { personalizeOpportunities } from './utils/opportunityMatching';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ViewType, Opportunity, UserProfile, ResumeEntry, ResumeOperationResult } from './types';
import { fetchOpportunities } from './services/opportunitiesService';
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
import { listResumes, uploadResume, deleteResume, retryResumeExtraction } from './services/resumeService';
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
import { IssueReportsView } from './components/views/IssueReportsView';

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

export function App({ initialView = 'overview' }: { initialView?: ViewType }) {
  // Navigation & Core States
  const [currentView, setCurrentView] = useState<ViewType>(initialView);
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);

  const navigateTo = (view: ViewType) => {
    if (currentView === view) return;
    const path = view === 'opportunities' ? '/opportunities/' : '/';
    window.history.pushState({ aortaView: view }, '', path);
    document.title = view === 'opportunities' ? 'Opportunities · AORTA' : 'Career dashboard · AORTA';
    setCurrentView(view);
    setSelectedOpportunity(null);
  };

  useEffect(() => {
    const restoreView = () => {
      const catalog = window.location.pathname.replace(/\/+$/, '') === '/opportunities';
      setCurrentView(catalog ? 'opportunities' : window.history.state?.aortaView ?? 'overview');
      document.title = catalog ? 'Opportunities · AORTA' : 'Career dashboard · AORTA';
      setSelectedOpportunity(null);
    };
    window.addEventListener('popstate', restoreView);
    return () => window.removeEventListener('popstate', restoreView);
  }, []);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(INITIAL_OPPORTUNITIES);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEMO_DEFAULT_PROFILE);
  const [resumes, setResumes] = useState<ResumeEntry[]>([]);
  const [resumeLoading, setResumeLoading] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Supabase Auth & Session State
  const [session, setSession] = useState<Session | null>(null);
  const [issueAdminId, setIssueAdminId] = useState<string | null>(null);
  const currentUserId = session?.user.id;
  const canManageIssues = Boolean(currentUserId && issueAdminId === currentUserId);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    if (!supabase || !currentUserId) return;
    let active = true;
    void supabase.from('profile_issue_admins').select('user_id').eq('user_id', currentUserId)
      .maybeSingle().then(({ data }) => {
        if (active) setIssueAdminId(data?.user_id ?? null);
      });
    return () => { active = false; };
  }, [currentUserId]);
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
    if (activeUserIdRef.current !== userId) {
      setOpportunities([]);
      setSelectedOpportunity(null);
    }
    activeUserIdRef.current = userId;
    setSyncStatus('saving');

    try {
      const [profileRes, savedRes, catalogRes] = await Promise.all([
        fetchUserProfile(userId, userEmail),
        fetchSavedOpportunityIds(userId),
        fetchOpportunities(),
      ]);
      if (activeUserIdRef.current !== userId) return; // Stale check

      if (profileRes.error) {
        setAsyncErrorMessage(`Failed to load profile: ${profileRes.error}`);
        setSyncStatus('error');
      } else if (profileRes.data) {
        setUserProfile(profileRes.data);
      }

      if (catalogRes.error) setAsyncErrorMessage(`Failed to load opportunities: ${catalogRes.error}`);
      if (savedRes.error) setAsyncErrorMessage(`Failed to load saved items: ${savedRes.error}`);
      if (catalogRes.data || savedRes.data) {
        const savedIds = savedRes.data ? new Set(savedRes.data) : null;
        setOpportunities((previous) => {
          const catalog = catalogRes.data ?? previous.filter((opp) => opp.verificationBadge !== 'Demo data — not verified');
          const knownSaved = savedIds ?? new Set(previous.filter((opp) => opp.saved).map((opp) => opp.id));
          return [
            ...catalog.map((opp) => ({ ...opp, saved: knownSaved.has(opp.id) })),
            ...INITIAL_OPPORTUNITIES.filter((opp) => knownSaved.has(opp.id)).map((opp) => ({ ...opp, saved: true })),
          ];
        });
      }
      setSyncStatus(profileRes.error || savedRes.error || catalogRes.error ? 'error' : 'synced');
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
    const auth = supabase.auth;

    // Check the server before restoring a saved session that may have been revoked.
    auth
      .getSession()
      .then(async ({ data }) => data.session ? (await auth.refreshSession()).data.session : null)
      .then((existingSession) => {
        if (!isMounted) return;
        setSession(existingSession);
        if (existingSession?.user) {
          if (activeUserIdRef.current !== existingSession.user.id) {
            loadUserData(existingSession.user.id, existingSession.user.email);
          }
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
      if (!isMounted || _event === 'INITIAL_SESSION') return;
      if (_event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      if (_event === 'SIGNED_OUT') setPasswordRecovery(false);
      setSession(newSession);
      if (_event === 'TOKEN_REFRESHED') return;

      if (newSession?.user) {
        if (activeUserIdRef.current !== newSession.user.id) {
          loadUserData(newSession.user.id, newSession.user.email);
        }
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
        setSelectedOpportunity((prev) => prev?.id === oppId ? { ...prev, saved: !nextSavedState } : prev);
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
      return uploadRes;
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

  const handleRetryExtraction = async (id: string): Promise<ResumeOperationResult> => {
    const userId = session?.user.id;
    if (!userId) return { success: false, error: 'Sign in to extract resume text.' };
    setResumeLoading(true);
    try {
      const result = await retryResumeExtraction(id);
      if (activeUserIdRef.current !== userId) {
        return { success: false, error: 'User session changed during extraction.' };
      }
      await loadResumes(userId);
      return result;
    } finally {
      if (activeUserIdRef.current === userId) setResumeLoading(false);
    }
  };

  // Refresh callback for resumes
  const handleRefreshResumes = useCallback(async () => {
    if (session?.user) {
      await loadResumes(session.user.id);
    }
  }, [session, loadResumes]);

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
    if (session?.user) return;
    setOpportunities(INITIAL_OPPORTUNITIES);
    setUserProfile(DEMO_DEFAULT_PROFILE);
    setResumes(INITIAL_RESUMES);
    setSelectedOpportunity(null);
    setSyncStatus('local');
  };

  const personalizedOpportunities = useMemo(() => personalizeOpportunities(opportunities, userProfile), [opportunities, userProfile]);
  const visibleOpportunities = session
    ? personalizedOpportunities.filter((opp) => opp.verificationBadge !== 'Demo data — not verified')
    : personalizedOpportunities;
  const selectedPersonalizedOpportunity = personalizedOpportunities.find(o => o.id === selectedOpportunity?.id) ?? selectedOpportunity;
  const catalogLoading = Boolean(session && syncStatus === 'saving' && opportunities.length === 0);

  // Metrics for Sidebar Badges
  const savedCount = opportunities.filter((o) => o.saved).length;
  const expiredCount = visibleOpportunities.filter((o) => {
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

  if (passwordRecovery || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('reset-password'))) {
    return <AuthScreen passwordReset recoverySession={Boolean(session && passwordRecovery)} />;
  }

  // Render AuthScreen if unauthenticated and not explicitly in demo bypass mode
  if (!session && !demoBypass) {
    return <AuthScreen onBypassDemo={() => setDemoBypass(true)} />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      {/* Sidebar Navigation */}
      <Sidebar
        canManageIssues={canManageIssues}
        currentView={currentView}
        onSelectView={navigateTo}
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
          onNavigateToProfile={() => navigateTo('profile')}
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
              opportunities={visibleOpportunities}
              isDemo={!session}
              userProfile={userProfile}
              onNavigate={navigateTo}
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'opportunities' && (
            <OpportunitiesView
              opportunities={visibleOpportunities}
              mode="all"
              isLoading={catalogLoading}
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'saved' && (
            <OpportunitiesView
              opportunities={personalizedOpportunities}
              mode="saved"
              isLoading={catalogLoading}
              onToggleSave={handleToggleSave}
              onSelectOpportunity={setSelectedOpportunity}
            />
          )}

          {currentView === 'expired' && (
            <OpportunitiesView
              opportunities={visibleOpportunities}
              mode="expired"
              isLoading={catalogLoading}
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
              key={session?.user.id ?? 'demo'}
              resumes={resumes}
              projects={userProfile.projects}
              authenticated={Boolean(session)}
              opportunities={visibleOpportunities}
              onAddResume={handleAddResume}
              onDeleteResume={handleDeleteResume}
              onRetryExtraction={handleRetryExtraction}
              onRefreshResumes={handleRefreshResumes}
              isLoading={resumeLoading}
            />
          )}

          {currentView === 'skills' && (
            <SkillGapView
              opportunities={visibleOpportunities}
              userProfile={userProfile}
              onNavigate={navigateTo}
            />
          )}

          {currentView === 'issue-reports' && (canManageIssues
            ? <IssueReportsView key={currentUserId} />
            : <p role="status" className="text-sm text-slate-600">Issue reports are available to the host account.</p>)}

          {currentView === 'settings' && (
            <SettingsView
              onResetSessionData={handleResetSessionData}
              isAuthenticated={Boolean(session?.user)}
            />
          )}
        </main>
      </div>

      {/* Opportunity Detail Modal */}
      <OpportunityDetailModal
        opportunity={selectedPersonalizedOpportunity}
        onClose={() => setSelectedOpportunity(null)}
        onToggleSave={handleToggleSave}
      />
    </div>
  );
}

export default App;
