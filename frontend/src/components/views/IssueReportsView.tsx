import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

type IssueReport = {
  id: string;
  description: string;
  created_at: string;
  resolved_at: string | null;
};

const reportsPerPage = 25;
const action = 'rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50';

export function IssueReportsView() {
  const [reports, setReports] = useState<IssueReport[]>([]);
  const [page, setPage] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [resolveError, setResolveError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const offset = page * reportsPerPage;
    void supabase.from('profile_issue_reports')
      .select('id,description,created_at,resolved_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + reportsPerPage)
      .then(({ data, error }) => {
        if (!active) return;
        setLoadError(Boolean(error));
        setReports(data?.slice(0, reportsPerPage) ?? []);
        setHasNextPage(Boolean(data && data.length > reportsPerPage));
        setLoading(false);
      });
    return () => { active = false; };
  }, [page, revision]);

  function showPage(nextPage: number) {
    setLoading(true);
    setResolveError('');
    if (nextPage === page) setRevision(value => value + 1);
    else setPage(nextPage);
  }

  async function resolve(reportId: string) {
    if (!supabase || resolvingId) return;
    setResolvingId(reportId);
    setResolveError('');
    try {
      const { data: resolvedAt, error } = await supabase.rpc('resolve_profile_issue', { report_id: reportId });
      if (error || typeof resolvedAt !== 'string') throw new Error('Resolution could not be confirmed.');
      setReports(current => current.map(report => report.id === reportId
        ? { ...report, resolved_at: resolvedAt }
        : report));
    } catch {
      setResolveError('Could not mark the report as resolved. Please try again.');
    } finally {
      setResolvingId(null);
    }
  }

  return (
    <section aria-labelledby="issue-reports-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="issue-reports-title" className="text-xl font-bold text-slate-900">Issue Reports</h2>
        <button type="button" className={action} disabled={loading || Boolean(resolvingId)} onClick={() => showPage(0)}>
          Refresh
        </button>
      </div>
      {loading && <p role="status" className="text-sm text-slate-600">Loading issue reports…</p>}
      {!loading && loadError && <p role="alert" className="text-sm text-rose-700">Could not load reports. Use Refresh to retry.</p>}
      {resolveError && <p role="alert" className="text-sm text-rose-700">{resolveError}</p>}
      {!loading && !loadError && !reports.length && (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          {page === 0 ? 'No issue reports yet.' : 'There are no more reports on this page.'}
        </p>
      )}
      {!loading && !loadError && reports.length > 0 && <ul className="space-y-3">
        {reports.map(report => (
          <li key={report.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <time dateTime={report.created_at} className="text-slate-600">{new Date(report.created_at).toLocaleString()}</time>
              {report.resolved_at ? (
                <span className="font-medium text-emerald-700">Resolved {new Date(report.resolved_at).toLocaleString()}</span>
              ) : (
                <button type="button" className={action} disabled={Boolean(resolvingId)} onClick={() => void resolve(report.id)}>
                  {report.id === resolvingId ? 'Resolving…' : 'Mark as resolved'}
                </button>
              )}
            </div>
            <p className="whitespace-pre-wrap break-words text-sm text-slate-900">{report.description}</p>
            <p className="break-all text-xs text-slate-500">Report ID {report.id}</p>
          </li>
        ))}
      </ul>}
      {(page > 0 || hasNextPage) && (
        <nav aria-label="Issue report pages" className="flex flex-wrap items-center gap-3">
          <button type="button" className={action} disabled={page === 0 || loading || Boolean(resolvingId)} onClick={() => showPage(page - 1)}>Previous</button>
          <span className="text-sm text-slate-600">Page {page + 1}</span>
          <button type="button" className={action} disabled={!hasNextPage || loading || Boolean(resolvingId)} onClick={() => showPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
