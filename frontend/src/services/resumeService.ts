// Resume service: talks to Supabase directly (Storage + `resumes` table, protected by RLS)
// and to the `extract-resume` Edge Function. FastAPI is not used by this client.

import { deleteStoredResume, extractStoredResume } from './resumeOperations';
import { supabase } from '../lib/supabase';
import { RESUME_MIME, validateResumeFile } from '../utils/resumeValidation';
import type {
  ResumeEntry,
  BackendResume,
  ResumeOperationResult,
} from '../types';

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
    errorMessage: raw.error_message ?? undefined,
    createdAt: raw.created_at || undefined,
    updatedAt: raw.updated_at || undefined,
  };
};

/** Columns needed by the UI; deliberately excludes the large `extracted_text`. */
const RESUME_LIST_COLUMNS =
  'id, user_id, title, file_name, file_size, file_type, storage_path, processing_status, extraction_status, error_message, word_count, is_primary, created_at, updated_at';

/** List all resumes for the authenticated user (RLS limits rows to the owner). */
export const listResumes = async (): Promise<{ data?: ResumeEntry[]; error?: string }> => {
  try {
    if (!supabase) throw new Error('Supabase client not configured');
    const { data, error } = await supabase
      .from('resumes')
      .select(RESUME_LIST_COLUMNS)
      .eq('is_demo_data', false)
      .order('created_at', { ascending: false });
    if (error) return { error: error.message };
    return { data: ((data ?? []) as BackendResume[]).map(mapBackendResumeToEntry) };
  } catch (err: any) {
    return { error: err?.message ?? 'Unexpected error while listing resumes' };
  }
};

/**
 * Upload a new resume directly to Supabase Storage, then record its metadata row.
 * Access is enforced by RLS (bucket policies on `<uid>/…` paths and the `resumes` table).
 * Text extraction is filled in afterwards by the `extract-resume` Edge Function, so the
 * row starts as `pending` with no extracted text.
 */
export const uploadResume = async (
  file: File
): Promise<ResumeOperationResult> => {
  try {
    if (!supabase) throw new Error('Supabase client not configured');

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const userId = sessionData?.session?.user?.id;
    if (sessionError || !userId) throw new Error('Unable to retrieve Supabase session');

    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const ext = validateResumeFile(file.name, file.size, head);

    const resumeId = crypto.randomUUID();
    const storagePath = `${userId}/${resumeId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('resumes')
      .upload(storagePath, file, { contentType: RESUME_MIME[ext], upsert: false });
    if (uploadError) {
      return { success: false, error: `Failed to upload file: ${uploadError.message}` };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'resume';
    const { error: insertError } = await supabase.from('resumes').insert({
      id: resumeId,
      user_id: userId,
      title: baseName,
      file_name: file.name,
      file_size: file.size,
      file_type: ext,
      storage_path: storagePath,
      processing_status: 'pending',
      extraction_status: 'pending',
      is_primary: false,
      is_demo_data: false,
    });

    if (insertError) {
      // Roll back the stored object so no orphan file is left behind.
      await supabase.storage.from('resumes').remove([storagePath]);
      return { success: false, error: `Failed to save resume: ${insertError.message}` };
    }

    const extraction = await extractStoredResume(supabase, resumeId);
    return {
      success: true,
      resumeId,
      warning: extraction.success ? undefined : `File saved. ${extraction.error}`,
    };
  } catch (err: any) {
    return { success: false, error: err?.message ?? 'Unexpected error during upload' };
  }
};

/** Keep metadata available for retries until the private file has been removed. */
export const deleteResume = (id: string): Promise<ResumeOperationResult> =>
  deleteStoredResume(supabase, id);

export const retryResumeExtraction = (id: string): Promise<ResumeOperationResult> =>
  extractStoredResume(supabase, id);
