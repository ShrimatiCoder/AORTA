import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Sparkles,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { SavedVersions, TailoringEditor } from './ResumeTailoring';
import type { Opportunity, ProjectEntry, ResumeEntry, ResumeOperationResult } from '../../types';

interface ResumesViewProps {
  resumes: ResumeEntry[];
  opportunities: Opportunity[];
  projects: ProjectEntry[];
  authenticated: boolean;
  // Called with a File object after validation; uploads and refreshes list via parent.
  onAddResume: (file: File) => Promise<ResumeOperationResult>;
  onDeleteResume: (id: string) => Promise<ResumeOperationResult>;
  onRetryExtraction: (id: string) => Promise<ResumeOperationResult>;
  onRefreshResumes?: () => Promise<void> | void;
  isLoading?: boolean;
}

export const ResumesView: React.FC<ResumesViewProps> = ({
  resumes, opportunities, projects, authenticated,
  onAddResume,
  onDeleteResume,
  onRetryExtraction,
  onRefreshResumes,
  isLoading = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [versionRevision, setVersionRevision] = useState(0);
  const [tailorModalResume, setTailorModalResume] = useState<ResumeEntry | null>(null);

  // Validation: PDF or DOCX, max 5MB
  const validateAndProcessFile = async (file: File) => {
    if (isSubmitting || isLoading) return;
    setUploadError(null);
    setUploadSuccess(null);

    const validExtensions = ['pdf', 'docx'];
    const extension = file.name.split('.').pop()?.toLowerCase();

    if (!extension || !validExtensions.includes(extension)) {
      setUploadError('Invalid file type. Only standard PDF (.pdf) and Word (.docx) documents are permitted.');
      return;
    }

    const maxSize = 5 * 1024 * 1024; // 5 MB
    if (file.size > maxSize) {
      setUploadError('File exceeds 5 MB size limit. Please upload an optimized resume document.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onAddResume(file);
      if (result && !result.success) {
        setUploadError(result.error || 'Upload failed');
      } else {
        setUploadSuccess(`Successfully uploaded "${file.name}".`);
        if (result.warning) setUploadError(result.warning);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (isSubmitting || isLoading) return;
    setUploadError(null);
    setUploadSuccess(null);
    setIsSubmitting(true);
    try {
      const result = await onDeleteResume(id);
      if (result && !result.success) {
        setUploadError(result.error || 'Delete failed');
      } else {
        setUploadSuccess(`Successfully deleted "${title}".`);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Delete failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetry = async (id: string) => {
    if (isSubmitting || isLoading) return;
    setIsSubmitting(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const result = await onRetryExtraction(id);
      if (result.success) setUploadSuccess('Resume text extracted successfully.');
      else setUploadError(result.error || 'Extraction failed. Please retry.');
    } catch {
      setUploadError('Extraction could not be completed. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Disclaimer on AI features */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3 shadow-xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-amber-950">Resume Storage & Document Parsing Notice</p>
          <p className="mt-0.5 text-amber-800">
            Your uploaded files are stored privately. Text extraction supports PDF and DOCX files; scanned PDFs
            need OCR and are not supported yet.
          </p>
        </div>
      </div>

      {/* Loading banner */}
      {(isLoading || isSubmitting) && (
        <div className="flex items-center gap-2 p-3 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-xl text-xs">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Synchronizing resumes with backend...</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            My Resumes & Tailored Versions
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your master resumes and create opportunity-specific tailored documents.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onRefreshResumes && (
            <button
              type="button"
              onClick={() => onRefreshResumes()}
              disabled={isLoading || isSubmitting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors disabled:opacity-50"
              title="Refresh resumes from backend"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          )}
          <button
            type="button"
            disabled
            title="Interactive resume draft builder is not yet implemented in this milestone."
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-xs"
          >
            <Plus className="w-4 h-4" /> Create Draft (Coming Soon)
          </button>
        </div>
      </div>

      {/* Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isSubmitting && !isLoading && fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/50'
            : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/50'
        } ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleFileChange}
          disabled={isSubmitting || isLoading}
          className="hidden"
        />
        <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <Upload className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900 mb-1">
          Upload Existing Resume (PDF or DOCX)
        </h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto mb-2">
          Drag and drop your file here, or click to browse. Max file size: 5 MB.
        </p>
        <span className="inline-block text-[11px] font-medium text-slate-400 uppercase tracking-wide">
          Supported: PDF &bull; DOCX
        </span>
      </div>

      {/* Validation Feedback Messages */}
      {uploadError && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span role="alert">{uploadError}</span>
        </div>
      )}
      {uploadSuccess && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span role="status">{uploadSuccess}</span>
        </div>
      )}

      {/* Resumes List */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          Saved Resumes ({resumes.length})
        </h2>

        {resumes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resumes.map((resume) => (
              <div
                key={resume.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">
                          {resume.title}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {resume.fileName} &bull; {resume.fileSizeFormatted}
                        </p>
                      </div>
                    </div>

                    {resume.isPrimary && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Primary
                      </span>
                    )}
                  </div>

                  <div className="mt-3 bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-xs text-slate-600 flex items-center justify-between">
                    <span>Target Focus: <strong>{resume.targetRole || 'Not specified'}</strong></span>
                    <span className="text-[11px] text-slate-400">Added {resume.uploadedAt}</span>
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-600" aria-live="polite">
                  <p>Text extraction: {resume.extractionStatus === 'completed'
                    ? `Completed (${resume.wordCount ?? 0} words)`
                    : resume.extractionStatus === 'empty' ? 'No selectable text'
                    : resume.extractionStatus === 'failed' ? 'Failed'
                    : 'Pending — refresh to check, or retry if it has stalled'}</p>
                  {resume.errorMessage && <p className="mt-1 text-amber-800">{resume.errorMessage}</p>}
                  {resume.extractionStatus !== 'completed' && (
                    <button type="button" disabled={isLoading || isSubmitting}
                      onClick={() => handleRetry(resume.id)}
                      className="mt-2 rounded-lg px-3 py-2 bg-slate-100 text-indigo-700 disabled:opacity-50">
                      Retry text extraction
                    </button>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!authenticated || resume.extractionStatus !== 'completed'}
                      title={!authenticated ? 'Sign in to tailor an uploaded resume' : resume.extractionStatus !== 'completed' ? 'Complete text extraction first' : undefined}
                      onClick={() => setTailorModalResume(resume)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Start Tailoring
                    </button>
                    {!resume.isPrimary && (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title="Primary resume selection persistence is not supported in the backend API yet."
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 bg-slate-50 border border-slate-200 cursor-not-allowed"
                      >
                        Set Primary (Unavailable)
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(resume.id, resume.title)}
                    disabled={isLoading || isSubmitting}
                    aria-label={`Delete ${resume.title}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Delete resume entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500 text-xs">
            {isLoading ? 'Loading resumes...' : 'No resume entries found. Upload your master resume to get started.'}
          </div>
        )}
      </div>

      {authenticated && <SavedVersions revision={versionRevision} resumes={resumes} />}
      {tailorModalResume && authenticated && (
        <TailoringEditor key={tailorModalResume.id} resume={tailorModalResume} opportunities={opportunities} projects={projects}
          onClose={() => setTailorModalResume(null)}
          onSaved={() => {
            setTailorModalResume(null);
            setUploadError(null);
            setUploadSuccess('Tailored version saved.');
            setVersionRevision(v => v + 1);
          }} />
      )}
    </div>
  );
};
