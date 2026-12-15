import type { SupabaseClient } from '@supabase/supabase-js';
import type { ResumeOperationResult } from '../types';

// Injectable client lets tests exercise the real persistence sequence without credentials.
export async function deleteStoredResume(
  client: SupabaseClient | null,
  id: string,
): Promise<ResumeOperationResult> {
  try {
    if (!client) throw new Error('Supabase client not configured');
    const { data: row, error } = await client.from('resumes')
      .select('id, storage_path').eq('id', id).maybeSingle();
    if (error) return { success: false, error: error.message };
    if (!row) return { success: false, error: 'Resume not found.' };
    if (!row.storage_path) return { success: false, error: 'Resume storage path is missing.' };

    // Storage remove is idempotent: retrying after a metadata failure is safe.
    const { error: storageError } = await client.storage.from('resumes').remove([row.storage_path]);
    if (storageError) return { success: false, error: 'Could not delete the file. Your resume remains listed; retry deletion.' };

    const { error: deleteError } = await client.from('resumes').delete().eq('id', id);
    if (deleteError) return { success: false, error: 'File removed, but its entry could not be deleted. Retry deletion to finish.' };
    return { success: true };
  } catch {
    return { success: false, error: 'Deletion could not be completed. Refresh and retry.' };
  }
}

export async function extractStoredResume(
  client: SupabaseClient | null,
  id: string,
): Promise<ResumeOperationResult> {
  try {
    if (!client) throw new Error('Supabase client not configured');
    const { data, error } = await client.functions.invoke('extract-resume', {
      body: { resume_id: id },
    });
    if (error || !['completed', 'empty'].includes(data?.status)) {
      return { success: false, error: 'Text extraction was not confirmed. Refresh to check its status, or retry extraction.' };
    }
    if (data.status === 'empty') {
      return { success: false, error: 'No selectable text found. Upload a text-based PDF or DOCX; scanned documents need OCR.' };
    }
    return { success: true, resumeId: id };
  } catch {
    // Do not overwrite server state: a timed-out request may still finish successfully.
    return { success: false, error: 'Could not reach text extraction. Refresh to check its status, or retry extraction.' };
  }
}
