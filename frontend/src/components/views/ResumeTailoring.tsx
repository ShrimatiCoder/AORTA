import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Opportunity, ProjectEntry, ResumeEntry } from '../../types';
import { analyzeResumeFit, confirmedResumeBullets, resumeDraftFromText, suggestWordingEdit, tailoringQuestions, wordingJobTerms } from '../../utils/resumeTailoring';
import { exportDocx, fingerprintDocx, readWordingVersion, restoreWordDocument, snapshotWordDocument, suggestDocxChanges, wordFromResumeText } from '../../utils/resumeDocument';
import type { WordingChange, WordingVersion } from '../../utils/resumeDocument';

import { ResumeJobGuidance } from './ResumeJobGuidance';

const button = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50';
const message = (error: unknown) => (error as {message?: string})?.message || 'Request failed. Please retry.';
type Version = { id: string; source_name: string; resume_id: string | null; target_name: string; created_at: string };

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

async function originalWordFile(resume: ResumeEntry) {
  if (!supabase || !resume.storagePath) throw new Error('The original Word file is unavailable.');
  const result = await supabase.storage.from('resumes').download(resume.storagePath);
  if (result.error) throw result.error;
  return result.data.arrayBuffer();
}

function tailoredWordName(fileName: string) {
  return fileName.replace(/\.docx$/i, '') + '-tailored.docx';
}

async function downloadWord(resume: ResumeEntry, version: WordingVersion, original?: ArrayBuffer) {
  const bytes = original ?? await originalWordFile(resume);
  download(await exportDocx(bytes, version), tailoredWordName(resume.fileName));
}

function WordingReview({changes, selected, onToggle}: {
  changes: WordingChange[]; selected?: number[]; onToggle?: (id: number) => void;
}) {
  return <ul className="space-y-3">
    {changes.map(change => <li key={change.paragraph} className="rounded-lg border border-slate-200 p-3 text-sm">
      <label className="flex items-start gap-2">
        {onToggle && <input type="checkbox" className="mt-1" checked={selected?.includes(change.paragraph)}
          onChange={() => onToggle(change.paragraph)} aria-label={'Apply edit: ' + change.text} />}
        <span>
          <span className="block text-slate-600">Original: {change.text}</span>
          <span className="mt-1 block">Revised: {change.text.replace(change.before, () => change.after)}</span>
        </span>
      </label>
    </li>)}
  </ul>;
}

export function TailoringEditor({resume, opportunities, projects, onClose, onSaved}: {
  resume: ResumeEntry; opportunities: Opportunity[]; projects: ProjectEntry[]; onClose: () => void; onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState('');
  const [targetId, setTargetId] = useState('');
  const [jobDescription, setJobDescription] = useState<string | null>(null);
  const [review, setReview] = useState<WordingVersion | null>(null);
  const [topic, setTopic] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [bullets, setBullets] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [working, setWorking] = useState(false);
  const original = useRef<ArrayBuffer | undefined>(undefined);
  const isWord = resume.fileType === 'docx' || /\.docx$/i.test(resume.fileName);
  const approved = review && bullets && {...review, bullets, changes: review.changes.filter(change => selected.includes(change.paragraph))};
  const textDraft = approved && !isWord ? resumeDraftFromText(source, approved.changes, bullets ?? []) : '';
  const canSave = !!approved && (approved.changes.length > 0 || !!bullets?.length);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const saveRequest = useRef<{id: string; body: string} | null>(null);
  const target = opportunities.find(o => o.id === targetId);
  const description = jobDescription ?? target?.description ?? '';
  const [fit, setFit] = useState<ReturnType<typeof analyzeResumeFit> | null>(null);
  const questions = fit ? tailoringQuestions(fit) : [];
  const lacksProjectDetails = fit && !fit.evidence.some(item => !item.suggested) && !fit.responsibilities.length;

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    let active = true;
    setError('');
    async function load() {
      if (!supabase) throw new Error('Sign in to load an uploaded resume.');
      const {data, error} = await supabase.from('resumes').select('extracted_text')
        .eq('id',resume.id).eq('extraction_status','completed').single();
      if (error) throw error;
      if (!data.extracted_text?.trim()) throw new Error('Extract resume text before tailoring.');
      if (active) setSource(data.extracted_text);
    }
    load().catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, [resume.id, attempt]);

  async function reviewWording() {
    if (!target || working) return;
    setError('');
    setWorking(true);
    try {
      const requirements = jobDescription === null ? target.requiredSkills : [];
      const effectiveDescription = topic.trim() ? description + '\nProject topic: ' + topic.trim() : description;
      const job = [effectiveDescription, ...requirements].join('\n');
      let version: WordingVersion;
      if (isWord) {
        original.current ??= await originalWordFile(resume);
        version = {format: 'wording-v1', fingerprint: await fingerprintDocx(original.current),
          changes: suggestDocxChanges(original.current, job)};
      } else {
        const terms = wordingJobTerms(job);
        const changes = source.split(/\r?\n/).flatMap((text, paragraph) => {
          const edit = suggestWordingEdit(text, terms);
          return edit ? [{paragraph, text, ...edit}] : [];
        }).slice(0, 12);
        version = {format: 'wording-v1', changes};
      }
      setReview(version);
      setSelected(version.changes.map(change => change.paragraph));
      setFit(analyzeResumeFit(source, effectiveDescription, requirements));
      setAnswers({});
      setBullets(null);
      saveRequest.current = null;
    } catch (e) { setError(message(e)); }
    finally { setWorking(false); }
  }

  async function save() {
    if (!supabase || !target || !approved || !canSave || saving) return;
    setSaving(true);
    setError('');
    try {
      // Keep the exact document and ID for retry after an ambiguous response.
      if (!saveRequest.current) {
        let body = textDraft;
        if (isWord) {
          const bytes = original.current ?? await originalWordFile(resume);
          const documentBase64 = await snapshotWordDocument(await exportDocx(bytes, approved));
          body = JSON.stringify({...approved, documentBase64});
        }
        saveRequest.current = {id: crypto.randomUUID(), body};
      }
      const {id, body} = saveRequest.current;
      const {error} = await supabase.from('tailored_resume_versions').insert({
        id, resume_id:resume.id, opportunity_id:target.id, source_name:resume.fileName,
        target_name:target.title + ' · ' + target.organization, body,
      });
      if (error) {
        if (error.code !== '23505') throw error;
        const existing = await supabase.from('tailored_resume_versions').select('body')
          .eq('id',id).single();
        if (existing.error || existing.data.body !== body) throw error;
      }
      onSaved();
    } catch (e) { setError(message(e)); }
    finally { setSaving(false); }
  }

  return <dialog ref={dialog} aria-labelledby="tailor-title" onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}
    className="m-auto w-[min(94vw,45rem)] max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-xl backdrop:bg-slate-900/50">
    <div className="flex justify-between items-start gap-4">
      <div><h2 id="tailor-title" className="font-bold text-xl">Tailor your resume</h2><p className="text-sm text-slate-600">{resume.fileName}</p></div>
      <button type="button" className={secondary} disabled={saving} onClick={onClose}>Close</button>
    </div>
    <label className="block my-4 text-sm font-semibold">Job or internship
      <select className="mt-1 block w-full rounded-lg border p-2" value={targetId} disabled={review !== null || working}
        onChange={e => {setTargetId(e.target.value); setJobDescription(null); setTopic('');}}>
        <option value="">Choose an opportunity</option>
        {opportunities.map(o => <option key={o.id} value={o.id}>{o.title} · {o.organization}</option>)}
      </select>
    </label>
    {!opportunities.length && <p>No catalog opportunities are available.</p>}
    {!source && !error && <p role="status">Loading resume text…</p>}
    {error && <p role="alert" className="my-3 text-sm text-rose-700">{error} {!source && <button className={secondary} onClick={()=>setAttempt(attempt+1)}>Retry</button>}</p>}
    {target && source && review === null && <div className="space-y-3">
      <label className="block text-sm font-semibold">Job description
        <textarea className="mt-1 block w-full rounded-lg border border-slate-300 p-3 text-sm font-normal" rows={7}
          value={description} maxLength={30_000}
          disabled={working} onChange={e => setJobDescription(e.target.value)} />
      </label>
      <p className="text-sm text-slate-600">Use the full posting or the specific project brief for a more precise review.</p>
      {!isWord && <p className="text-sm text-slate-600">A PDF can produce an editable Word draft from its extracted text. Upload the original .docx to keep the existing Word layout.</p>}
      <button type="button" className={button} disabled={working || !description.trim()} onClick={reviewWording}>
        {working ? 'Reviewing…' : 'Analyze resume against job'}
      </button>
    </div>}
    {review && <>
      {fit && <ResumeJobGuidance fit={fit} projects={projects} />}
      {lacksProjectDetails && bullets === null && <section className="space-y-2 rounded-lg bg-amber-50 p-4 text-sm">
        <p>This posting does not describe the actual work in enough detail to assess your fit. For a listing with multiple faculty projects, choose one topic and add its tasks or requirements.</p>
        {target && <a href={target.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-700 underline">Open the original posting</a>}
        <label className="block font-semibold">Faculty project or role details
          <textarea className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 font-normal" rows={4}
            maxLength={4000} value={topic} disabled={working} onChange={event => setTopic(event.target.value)} />
        </label>
        <button type="button" className={button} disabled={!topic.trim() || working} onClick={reviewWording}>Analyze this project</button>
        {review.changes.length > 0 && <button type="button" className={secondary} disabled={working}
          onClick={() => setBullets([])}>Review wording edits</button>}
      </section>}
      {!lacksProjectDetails && bullets === null && <section className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
        <h3 className="font-semibold">A few questions about your experience</h3>
        {questions.length ? <p>Answer with a sentence you can stand behind. Leave a question blank if it doesn’t apply. Your answers become draft bullets for you to review.</p>
          : <p>Your resume already documents the recognized skills. Add another relevant achievement if you have one.</p>}
        {(questions.length ? questions : [{key: 'extra', prompt: 'What other relevant work did you personally complete?', example: undefined}]).map(question =>
          <label className="block font-medium" key={question.key}>
            {question.prompt}
            {question.example && <span className="block text-xs text-slate-600">{question.example}</span>}
            <textarea className="mt-1 block w-full rounded-lg border border-slate-300 p-2 font-normal" rows={2} maxLength={450}
              placeholder="Describe what you did and what you delivered"
              value={answers[question.key] ?? ''} onChange={event => {
                const value = event.target.value;
                setAnswers(current => ({...current, [question.key]: value}));
              }} />
          </label>)}
        <button type="button" className={button} onClick={() => {
          setBullets(confirmedResumeBullets(questions.length ? questions : [{key: 'extra', prompt: ''}], answers));
          saveRequest.current = null;
        }}>Build tailored resume</button>
      </section>}
      {bullets !== null && <>
      <h3 className="mb-2 text-sm font-semibold">Review your tailored resume</h3>
      {bullets.length > 0 && <ul className="mb-3 list-disc space-y-1 pl-5 text-sm" aria-label="New resume bullets">
        {bullets.map(bullet => <li key={bullet}>{bullet}</li>)}
      </ul>}
      {textDraft && <pre className="mb-3 max-h-64 overflow-auto whitespace-pre-wrap rounded border p-3 text-sm">{textDraft}</pre>}
      {review.changes.length > 0 ? <WordingReview changes={review.changes} selected={selected}
        onToggle={saving ? undefined : id => {
          setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
          saveRequest.current = null;
        }} /> : <p className="text-sm text-slate-600">The original wording is retained. Any confirmed examples appear in Additional Relevant Experience.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={secondary} disabled={saving || working} onClick={() => setBullets(null)}>
          {lacksProjectDetails ? 'Edit role details' : 'Edit answers'}
        </button>
        {isWord && <button type="button" className={secondary} disabled={working || saving || !canSave} onClick={async () => {
          if (!approved) return;
          setWorking(true);
          setError('');
          try { await downloadWord(resume, approved, original.current); }
          catch (e) { setError(message(e)); }
          finally { setWorking(false); }
        }}>Download tailored Word file</button>}
        {!isWord && textDraft && <button type="button" className={secondary}
          onClick={() => download(wordFromResumeText(textDraft), 'tailored-resume.docx')}>Download editable Word draft</button>}
        <button type="button" className={button} disabled={!canSave || saving || working} onClick={save}>
          {saving ? 'Saving…' : 'Save separate version'}
        </button>
      </div>
      </>}
      <button type="button" className={secondary + ' mt-4'} disabled={saving || working} onClick={() => {
        setReview(null);
        setTopic('');
        setBullets(null);
        saveRequest.current = null;
      }}>Change job description</button>
    </>}
  </dialog>;
}

export function SavedVersions({revision, resumes}: {revision: number; resumes: ResumeEntry[]}) {
  const [versions,setVersions] = useState<Version[]>([]);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [selected,setSelected] = useState('');
  const [body,setBody] = useState('');
  const [downloading, setDownloading] = useState(false);
  const editVersion = readWordingVersion(body);
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    let active = true;
    async function load() {
      if (!supabase) throw new Error('Sign in to view versions.');
      setError(''); setLoading(true);
      const list = await supabase.from('tailored_resume_versions').select('id,resume_id,source_name,target_name,created_at').order('created_at',{ascending:false});
      if (list.error) throw list.error;
      if (active) setVersions(list.data);
      if (selected) {
        const version = await supabase.from('tailored_resume_versions').select('body').eq('id',selected).single();
        if (version.error) throw version.error;
        if (active) setBody(version.data.body);
      }
    }
    load().catch(e=>{if(active) setError(message(e));}).finally(()=>{if(active) setLoading(false);});
    return ()=>{active=false;};
  },[revision,selected,attempt]);
  return <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
    <h2 className="font-semibold">Saved tailored versions</h2>
    {error && <p role="alert">{error} <button className={secondary} onClick={()=>setAttempt(attempt+1)}>Retry</button></p>}
    {loading && <p role="status">Loading…</p>}
    {!error && !loading && !versions.length && <p className="text-sm text-slate-600">Your reviewed drafts will appear here.</p>}
    {versions.map(v=><div key={v.id} className="border-t pt-3">
      <button className="text-left text-indigo-700 font-medium" aria-expanded={selected===v.id}
        onClick={()=>{setBody('');setSelected(selected===v.id?'':v.id);}}>{v.target_name}</button>
      <p className="text-xs text-slate-600">{v.source_name} · {new Date(v.created_at).toLocaleString()}</p>
      {selected === v.id && body && (editVersion ? <>
        <div className="my-3"><WordingReview changes={editVersion.changes} /></div>
        {!!editVersion.bullets?.length && <ul className="my-3 list-disc pl-5 text-sm">{editVersion.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}</ul>}
        {editVersion.documentBase64 ? <button type="button" className={secondary} onClick={() => {
          try { download(restoreWordDocument(editVersion.documentBase64!), tailoredWordName(v.source_name)); }
          catch (e) { setError(message(e)); }
        }}>Download tailored Word file</button> : editVersion.fingerprint && (resumes.some(resume => resume.id === v.resume_id)
          ? <button type="button" className={secondary} disabled={downloading} onClick={async () => {
            const resume = resumes.find(item => item.id === v.resume_id);
            if (!resume) return;
            setDownloading(true);
            setError('');
            try { await downloadWord(resume, editVersion); }
            catch (e) { setError(message(e)); }
            finally { setDownloading(false); }
          }}>Download tailored Word file</button>
          : <p className="text-sm text-slate-600">The original Word upload is needed to recreate this download.</p>)}
      </> : <>
        <pre className="mt-3 whitespace-pre-wrap break-words text-sm font-sans">{body}</pre>
        <button type="button" className={secondary}
          onClick={() => download(new Blob([body], {type: 'text/plain;charset=utf-8'}), 'tailored-resume.txt')}>
          Download text draft
        </button>
        <button type="button" className={secondary} onClick={() => download(wordFromResumeText(body), 'tailored-resume.docx')}>
          Download editable Word draft
        </button>
      </>)}
    </div>)}
  </section>;
}
