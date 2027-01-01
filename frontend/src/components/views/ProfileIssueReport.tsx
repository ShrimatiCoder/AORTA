import { useRef, useState, type FormEvent } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';

export function ProfileIssueReport() {
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const reportId = useRef<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || submitting || !description.trim()) return;
    setSubmitting(true);
    setError('');
    setSaved(false);
    reportId.current ??= crypto.randomUUID();

    try {
      const { data, error: submissionError } = await supabase.functions.invoke('report-profile-issue', {
        body: { id: reportId.current, description: description.trim() },
      });
      if (submissionError instanceof FunctionsHttpError) {
        const response = await submissionError.context.json().catch(() => null);
        throw new Error(response?.error ?? 'Could not submit your report. Please try again.');
      }
      if (submissionError || data?.id !== reportId.current) {
        throw new Error('Could not confirm that your report was saved. Please try again.');
      }
      reportId.current = null;
      setDescription('');
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <label htmlFor="profile-issue" className="block text-sm font-semibold text-slate-900">Report an issue</label>
      <textarea
        id="profile-issue"
        rows={3}
        maxLength={2000}
        required
        disabled={submitting}
        value={description}
        onChange={(event) => {
          reportId.current = null;
          setDescription(event.target.value);
          setSaved(false);
          setError('');
        }}
        aria-describedby="profile-issue-help"
        placeholder="What were you trying to do, and what happened?"
        className="w-full rounded-lg border border-slate-200 p-2.5 text-xs focus:border-indigo-500 focus:outline-none"
      />
      <p id="profile-issue-help" className="text-xs text-slate-600">
        Your report goes to AORTA support. Leave passwords and other sensitive details out.
      </p>
      <button
        type="submit"
        disabled={submitting || !description.trim()}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
      >
        {submitting ? 'Submitting…' : 'Submit issue'}
      </button>
      {saved && <p role="status" className="text-xs text-emerald-700">Your issue report was saved.</p>}
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    </form>
  );
}
