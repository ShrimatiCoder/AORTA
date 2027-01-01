import type { ProjectEntry } from '../../types';
import { analyzeResumeFit, projectSkillGuidance } from '../../utils/resumeTailoring';

export function ResumeJobGuidance({fit, projects}: {
  fit: ReturnType<typeof analyzeResumeFit>;
  projects: ProjectEntry[];
}) {
  const items = fit.evidence.slice(0, 12);
  return <section className="my-4 space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
    <h3 className="font-semibold">Job skills and project ideas</h3>
    {items.length ? <ul className="space-y-3">
      {items.map(item => {
        const guidance = projectSkillGuidance(item.skill, projects, fit.projectExcerpts);
        return <li key={item.skill} className="border-t border-slate-100 pt-3">
          <h4 className="font-semibold">{item.skill}</h4>
          <p className="text-xs text-slate-600">{item.suggested ? 'Suggested preparation for this type of role' : item.listed ? 'Listed skill' : 'Mentioned in the posting'} · {item.status}</p>
          {item.example && <p className="mt-1">Resume: {item.example}</p>}
          {guidance.suggestions.map(({project, direct}) => <div key={project.id} className="mt-2">
            <p><strong>{project.title}</strong> · {direct ? 'Skill mentioned in your profile project' : 'Related project to review'}</p>
            {project.description && <p className="mt-1 line-clamp-3 text-slate-600">{project.description}</p>}
            {!direct && <p className="text-xs text-slate-600">Use this project to show the related work you did. Name the requested skill only if you used it.</p>}
            <p className="mt-1 text-xs text-slate-700">Bullet starter: In {project.title}, [your contribution] using [tool or method] to [result you can support].</p>
          </div>)}
          {!guidance.suggestions.length && guidance.relatedExcerpt && <p className="mt-2">
            <strong>Related resume project:</strong> {guidance.relatedExcerpt}
          </p>}
          <p className="mt-2 text-slate-700">{guidance.prompt}</p>
          {!item.example && !guidance.suggestions.some(suggestion => suggestion.direct) && <p className="mt-1 text-xs text-slate-600">
            If you haven’t used {item.skill}, leave it off your resume. Try a small project with it, then describe what you built.
          </p>}
        </li>;
      })}
    </ul> : <p className="text-slate-600">Use the posting excerpts below to identify tasks you could demonstrate with a real project.</p>}
    {items.length === 0 && projects.length > 0 && <p>Projects to review: {projects.slice(0, 5).map(project => project.title).join(', ')}.</p>}
    {!!fit.taskEvidence.length && <div className="space-y-2">
      <h4 className="font-semibold">Responsibilities and resume evidence</h4>
      <ul className="space-y-2">{fit.taskEvidence.map(({task, excerpt}) => <li key={task}>
        <p>{task}</p>
        <p className="text-xs text-slate-600">{excerpt ? 'Related resume wording to verify: ' + excerpt : 'No clear evidence in your resume.'}</p>
      </li>)}</ul>
    </div>}
    {fit.checklist.length > 0 && <details open={!items.length}>
      <summary className="cursor-pointer font-semibold">Posting excerpts to review</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">{fit.checklist
        .map((line, index) => <li key={index}>{line}</li>)}</ul>
    </details>}
  </section>;
}
