export type ViewType =
  | 'overview'
  | 'opportunities'
  | 'saved'
  | 'expired'
  | 'profile'
  | 'resumes'
  | 'skills'
  | 'issue-reports'
  | 'settings';

export type OpportunityType = 'Full-time' | 'Part-time' | 'Contract' | 'Job' | 'Internship' | 'Research' | 'Fellowship';

export type OpportunityDomain =
  | 'Software Engineering'
  | 'Data Science & AI'
  | 'Cybersecurity'
  | 'Cloud & DevOps'
  | 'Product & Design'
  | 'Hardware & VLSI';

export type OpportunityStatus = 'active' | 'expired' | 'deadline-unavailable';

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  hostCategory?: 'IIT' | 'NIT' | 'Government' | 'Private company' | 'Other host';
  organizationType?: 'Enterprise' | 'Startup' | 'Public Sector / Govt' | 'Research Institute';
  location: string;
  isRemote: boolean;
  opportunityType: OpportunityType;
  domain?: OpportunityDomain;
  stipendOrSalary: string;
  compensationStatus?: 'paid' | 'unpaid' | 'unknown';
  applicantFeeStatus?: 'none' | 'required' | 'unknown';
  deadline: string | null; // ISO YYYY-MM-DD or null
  sourceName: string;
  sourceUrl: string;
  verificationBadge: 'Demo data — not verified' | 'Imported — unverified' | 'Source verified';
  eligibilitySummary: string;
  eligibilityCriteria: string[];
  requiredSkills: string[];
  description: string;
  applicationUrl: string;
  saved: boolean;
  matchScore?: number; // Percentage of listed skills recorded in the profile
  skillMatch?: { requirements: string[]; matched: string[]; missing: string[]; score?: number; evidence: { skill: string; sources: string[] }[] };
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startYear: string;
  endYear: string;
  grade: string;
}

export interface ExperienceEntry {
  id: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
}

export interface ProjectEntry {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  link?: string;
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl?: string;
}

export interface UserProfile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  preferredLocations: string[];
  careerInterests: string[];
  skills: string[];
  softSkills: string[];
  achievements: string[];
  careerGoals: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
}

export interface BackendResume {
  id: string;
  user_id: string;
  title: string | null;
  file_name: string | null;
  file_size: number | null;
  file_type: string | null;
  storage_path: string | null;
  processing_status: string | null;
  extraction_status: string | null;
  word_count: number | null;
  error_message?: string | null;
  is_primary: boolean | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface BackendResumeListResponse {
  resumes: BackendResume[];
}

export interface ResumeOperationResult {
  success: boolean;
  error?: string;
  warning?: string;
  resumeId?: string;
}

export interface ResumeEntry {
  /** Unique identifier (backend UUID) */
  id: string;
  /** Human‑readable title */
  title: string;
  /** Original file name */
  fileName: string;
  /** Human‑readable size (e.g. "184 KB") formatted from bytes */
  fileSizeFormatted: string;
  /** Display date of upload */
  uploadedAt: string;
  /** Target role for tailoring (not stored in backend database) */
  targetRole?: string;
  /** Primary master flag from backend */
  isPrimary: boolean;
  /** Count of tailored versions */
  tailoredVersionCount: number;
  /** Owner user ID */
  userId?: string;
  /** Raw file size in bytes */
  fileSize?: number;
  /** File extension / MIME subtype (e.g. "pdf", "docx") */
  fileType?: string;
  /** Storage bucket path */
  storagePath?: string;
  /** Processing status (e.g. "completed") */
  processingStatus?: string;
  /** Extraction status */
  extractionStatus?: string;
  errorMessage?: string;
  /** Word count of extracted text */
  wordCount?: number;
  /** Creation timestamp */
  createdAt?: string;
  /** Last update timestamp */
  updatedAt?: string;
}
