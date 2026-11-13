// Resume Service for interacting with the FastAPI backend
// Uses Supabase auth token for Authorization header
// Environment variable VITE_API_BASE_URL must be set to the backend base URL

import { supabase } from '../lib/supabase';
import type {
  ResumeEntry,
  BackendResume,
  BackendResumeListResponse,
  ResumeOperationResult,
} from '../types';

/** Get the base URL for the backend API. Throws if not configured. */
const getBaseUrl = (): string => {
  const base = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!base) {
    throw new Error('VITE_API_BASE_URL is not configured');
  }
  // Remove any trailing slashes to avoid double slash in URLs
  return base.replace(/\/+$/, '');
};

/** Retrieve the current Supabase session access token. */
const getAccessToken = async (): Promise<string> => {
  if (!supabase) {
    throw new Error('Supabase client not configured');
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session) {
    throw new Error('Unable to retrieve Supabase session');
  }
  const token = data.session.access_token;
  if (!token) {
    throw new Error('Supabase session missing access token');
  }
  return token;
};

/**
 * Safely parse error details from a failed Response without consuming the body stream twice.
 */
const parseErrorResponse = async (response: Response, defaultAction: string): Promise<string> => {
  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return `${defaultAction} failed (${response.status})`;
  }

  if (rawText.trim()) {
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.detail === 'string') {
          return parsed.detail;
        }
        if (Array.isArray(parsed.detail)) {
          // FastAPI returns [{loc, msg, type}, ...] for validation errors
          const messages = parsed.detail
            .map((item: any) => (item && typeof item === 'object' && item.msg ? String(item.msg) : JSON.stringify(item)))
            .filter(Boolean);
          if (messages.length > 0) {
            return messages.join('; ');
          }
        }
        if (typeof parsed.message === 'string') {
          return parsed.message;
        }
      }
    } catch {
      // Non-JSON response, return raw text snippet
    }
    return rawText.length > 300 ? `${rawText.slice(0, 300)}...` : rawText;
  }

  return `${defaultAction} failed (${response.status})`;
};

/**
 * Map backend database record to frontend ResumeEntry model.
 * Strict 1:1 mapping: does not invent target_role or assume artificial defaults.
 */
export const mapBackendResumeToEntry = (raw: BackendResume): ResumeEntry => {
  const bytes =
    typeof raw.file_size === 'number' && !isNaN(raw.file_size) && raw.file_size >= 0
      ? raw.file_size
      : 0;

  const formattedSize =
    bytes > 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(bytes / 1024)} KB`;

  let formattedDate = 'Recently';
  if (raw.created_at) {
    const d = new Date(raw.created_at);
    if (!isNaN(d.getTime())) {
      formattedDate = d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }

  return {
    id: String(raw.id),
    title: raw.title || raw.file_name || 'Untitled Resume',
    fileName: raw.file_name || 'resume.pdf',
    fileSizeFormatted: formattedSize,
    uploadedAt: formattedDate,
    targetRole: undefined, // Backend does not store target_role; do not invent one
    isPrimary: Boolean(raw.is_primary),
    tailoredVersionCount: 0,
    userId: raw.user_id,
    fileSize: bytes,
    fileType: raw.file_type || undefined,
    storagePath: raw.storage_path || undefined,
    processingStatus: raw.processing_status || undefined,
    extractionStatus: raw.extraction_status || undefined,
    wordCount: raw.word_count ?? undefined,
    createdAt: raw.created_at || undefined,
    updatedAt: raw.updated_at || undefined,
  };
};

/** List all resumes for the authenticated user. */
export const listResumes = async (): Promise<{ data?: ResumeEntry[]; error?: string }> => {
  try {
    const token = await getAccessToken();
    const response = await fetch(`${getBaseUrl()}/api/resumes/`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorMsg = await parseErrorResponse(response, 'Failed to fetch resumes');
      return { error: errorMsg };
    }

    const json: BackendResumeListResponse | BackendResume[] = await response.json();
    const rawList: BackendResume[] = Array.isArray(json)
      ? json
      : (json.resumes || []);
    const data = rawList.map(mapBackendResumeToEntry);
    return { data };
  } catch (err: any) {
    return { error: err?.message ?? 'Unexpected error while listing resumes' };
  }
};

/** Upload a new resume file. */
export const uploadResume = async (
  file: File
): Promise<ResumeOperationResult> => {
  try {
    const token = await getAccessToken();
    const form = new FormData();
    form.append('file', file);
    const response = await fetch(`${getBaseUrl()}/api/resumes/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    });

    if (!response.ok) {
      const errorMsg = await parseErrorResponse(response, 'Upload');
      return { success: false, error: errorMsg };
    }

    const resJson = await response.json();
    return { success: true, resumeId: resJson.resume_id };
  } catch (err: any) {
    return { success: false, error: err?.message ?? 'Unexpected error during upload' };
  }
};

/** Delete an existing resume by its ID. */
export const deleteResume = async (
  id: string
): Promise<ResumeOperationResult> => {
  try {
    const token = await getAccessToken();
    const response = await fetch(`${getBaseUrl()}/api/resumes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorMsg = await parseErrorResponse(response, 'Delete');
      return { success: false, error: errorMsg };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message ?? 'Unexpected error during delete' };
  }
};
