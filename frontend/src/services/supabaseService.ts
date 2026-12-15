import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { UserProfile, Opportunity } from '../types';

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
}

/**
 * Loads the user profile for the specified authenticated user ID.
 */
export async function fetchUserProfile(
  userId: string,
  userEmail?: string
): Promise<ServiceResult<UserProfile>> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: 'Supabase client is not configured' };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      return { data: null, error: error.message };
    }

    if (!data) {
      // Row not created yet; initialize default profile row
      const defaultProfile: UserProfile = {
        fullName: '',
        headline: '',
        email: userEmail || '',
        phone: '',
        location: '',
        preferredLocations: ['Bengaluru', 'Remote'],
        careerInterests: ['Software Engineering'],
        skills: [],
        softSkills: [],
        achievements: [],
        careerGoals: '',
        education: [],
        experience: [],
        projects: [],
        certifications: [],
      };

      const { error: insertError } = await supabase.from('profiles').insert({
        id: userId,
        email: userEmail || '',
        full_name: '',
        headline: '',
        preferred_locations: defaultProfile.preferredLocations,
        career_interests: defaultProfile.careerInterests,
        skills: [],
        education: [],
        experience: [],
        projects: [],
        certifications: [],
      });

      if (insertError) {
        return { data: null, error: insertError.message };
      }

      return { data: defaultProfile, error: null };
    }

    const profile: UserProfile = {
      fullName: data.full_name || '',
      headline: data.headline || '',
      email: data.email || userEmail || '',
      phone: data.phone || '',
      location: data.location || '',
      preferredLocations: Array.isArray(data.preferred_locations) ? data.preferred_locations : [],
      careerInterests: Array.isArray(data.career_interests) ? data.career_interests : [],
      skills: Array.isArray(data.skills) ? data.skills : [],
      softSkills: Array.isArray(data.soft_skills) ? data.soft_skills : [],
      achievements: Array.isArray(data.achievements) ? data.achievements : [],
      careerGoals: data.career_goals || '',
      education: Array.isArray(data.education) ? data.education : [],
      experience: Array.isArray(data.experience) ? data.experience : [],
      projects: Array.isArray(data.projects) ? data.projects : [],
      certifications: Array.isArray(data.certifications) ? data.certifications : [],
    };

    return { data: profile, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to fetch user profile' };
  }
}

/**
 * Persists updated profile to Supabase with strict user isolation.
 */
export async function persistUserProfile(
  userId: string,
  profile: UserProfile
): Promise<{ success: boolean; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: false, error: 'Supabase client is not configured' };
  }

  try {
    const payload = {
      id: userId,
      full_name: profile.fullName,
      headline: profile.headline,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      preferred_locations: profile.preferredLocations,
      career_interests: profile.careerInterests,
      skills: profile.skills,
      soft_skills: profile.softSkills,
      achievements: profile.achievements,
      career_goals: profile.careerGoals,
      education: profile.education,
      experience: profile.experience,
      projects: profile.projects,
      certifications: profile.certifications,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('profiles').upsert(payload, {
      onConflict: 'id',
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to save profile' };
  }
}

/**
 * Loads saved opportunity IDs for the authenticated user.
 */
export async function fetchSavedOpportunityIds(
  userId: string
): Promise<ServiceResult<string[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: 'Supabase client is not configured' };
  }

  try {
    const { data, error } = await supabase
      .from('saved_opportunities')
      .select('opportunity_id')
      .eq('user_id', userId);

    if (error) {
      return { data: null, error: error.message };
    }

    const ids = data ? data.map((row: any) => row.opportunity_id) : [];
    return { data: ids, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to fetch saved opportunities' };
  }
}

/**
 * Persists bookmarking an opportunity (with snapshot and source provenance).
 */
export async function persistSaveOpportunity(
  userId: string,
  opportunity: Opportunity
): Promise<{ success: boolean; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: false, error: 'Supabase client is not configured' };
  }

  try {
    const snapshot = {
      id: opportunity.id,
      title: opportunity.title,
      organization: opportunity.organization,
      location: opportunity.location,
      opportunityType: opportunity.opportunityType,
      domain: opportunity.domain,
      stipendOrSalary: opportunity.stipendOrSalary,
      compensationStatus: opportunity.compensationStatus,
      applicantFeeStatus: opportunity.applicantFeeStatus,
      deadline: opportunity.deadline,
      matchScore: opportunity.matchScore,
      verificationBadge: opportunity.verificationBadge,
      sourceUrl: opportunity.sourceUrl,
      applicationUrl: opportunity.applicationUrl,
    };

    const { error } = await supabase.from('saved_opportunities').upsert(
      {
        user_id: userId,
        opportunity_id: opportunity.id,
        opportunity_snapshot: snapshot,
        is_demo_data: opportunity.verificationBadge === 'Demo data — not verified',
      },
      { onConflict: 'user_id,opportunity_id' }
    );

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to persist saved opportunity' };
  }
}

/**
 * Removes a saved opportunity from Supabase.
 */
export async function persistUnsaveOpportunity(
  userId: string,
  opportunityId: string
): Promise<{ success: boolean; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: false, error: 'Supabase client is not configured' };
  }

  try {
    const { error } = await supabase
      .from('saved_opportunities')
      .delete()
      .eq('user_id', userId)
      .eq('opportunity_id', opportunityId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to remove saved opportunity' };
  }
}
