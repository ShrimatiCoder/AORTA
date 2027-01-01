import type { ProjectEntry } from '../types';

export interface ResumeEdit {
  index: number;
  before: string;
  after: string;
  terms: string[];
  kind: 'reorder' | 'highlight';
}

const generic = new Set(('the and for are was were been into than you our they them who can may must more most all any both also other such these those which where within has had having through including across join provide strong etc an as in to of at by is it on or be do not no with from that this have will your their role team work experience skills requirements responsible including using used looking degree years about opportunity candidate strong knowledge excellent ability intern internship company should would working related seeking preferred required responsibilities position description').split(' '));

function tokens(text: string) {
  return (text.toLowerCase().match(/[\p{L}\d]+(?:[.+#/-][\p{L}\d]+|[+#]+)*/gu) ?? [])
    .filter(word => (word.length > 2 || ['ai', 'ml', 'ux', 'ui', 'hr', 'go', 'r', 'c'].includes(word)) && !generic.has(word) && !/^\d+$/.test(word));
}

export function suggestResumeEdits(source: string, target: string): ResumeEdit[] {
  const wanted = new Set(tokens(target));
  const suggestions: ResumeEdit[] = [];
  const seen = new Set<string>();
  // PDF extraction can place a whole page on one line. Use sentence boundaries
  // as well as paragraphs while retaining offsets in the untouched original.
  const segments = source.matchAll(/[^\n]+?(?=\n|$|(?<=[.!?])\s+(?=[A-Z•]))/g);
  for (const segment of segments) {
    const before = segment[0];
    const index = segment.index;
    const line = before.trim();
    if (!line || line.length > 650 || seen.has(line) || /@|https?:\/\//i.test(line)) continue;
    const terms = [...new Set(tokens(line).filter(term => wanted.has(term)))];
    if (!terms.length) continue;
    seen.add(line);
    const list = line.match(/^((?:(?:technical|core|key) )?skills|technologies|tools|languages)\s*:\s*(.+)$/i);
    if (list) {
      const items = list[2].split(/[,;]/).map(item => item.trim()).filter(Boolean);
      const matched = items.filter(item => tokens(item).some(term => wanted.has(term)));
      if (matched.length && matched.length < items.length) {
        const sorted = [...matched, ...items.filter(item => !matched.includes(item))];
        if (sorted.some((item, i) => item !== items[i])) {
          suggestions.push({index, before, after: list[1] + ': ' + sorted.join(', '), terms, kind:'reorder'});
          continue;
        }
      }
    }
    // Keep the whole statement, including qualifiers, metrics and dates.
    if (line.length >= 20) suggestions.push({index, before, after:line.replace(/^[-•*]\s+/, ''), terms, kind:'highlight'});
  }
  return suggestions.sort((a,b) => b.terms.length - a.terms.length || a.index - b.index).slice(0, 5);
}

export function applyResumeEdits(source: string, accepted: ResumeEdit[]) {
  let body = source;
  const highlights: string[] = [];
  for (const edit of [...accepted].sort((a,b) => b.index - a.index)) {
    if (!source.startsWith(edit.before, edit.index)) continue;
    if (edit.kind === 'reorder') {
      body = body.slice(0,edit.index) + edit.after + body.slice(edit.index + edit.before.length);
    } else highlights.unshift('• ' + edit.after);
  }
  if (!highlights.length) return body;
  const section = 'Selected highlights\n' + highlights.join('\n');
  const heading = /^(?:experience|education|skills|projects|work experience)\s*:?\s*$/im.exec(body);
  return heading ? body.slice(0,heading.index) + section + '\n\n' + body.slice(heading.index) : body + '\n\n' + section;
}

const sectionNames: Record<string, string> = {
  summary: 'Professional Summary', 'professional summary': 'Professional Summary',
  profile: 'Professional Summary', objective: 'Career Objective',
  skills: 'Skills', 'technical skills': 'Skills', 'core skills': 'Skills', 'technical competencies': 'Skills',
  experience: 'Experience', 'work experience': 'Experience', 'professional experience': 'Experience',
  employment: 'Experience', internships: 'Internships',
  projects: 'Projects', 'personal projects': 'Projects', 'academic projects': 'Projects',
  education: 'Education', qualifications: 'Education', certifications: 'Certifications',
  awards: 'Awards', achievements: 'Achievements', publications: 'Publications',
  volunteering: 'Volunteering', languages: 'Languages', interests: 'Interests',
};

export function resumeSections(source: string) {
  const sections: {title: string; lines: string[]}[] = [{title: '', lines: []}];
  for (const raw of source.trim().split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^([\w ]+?)(?:\s*:\s*(.*))?$/.exec(line);
    const title = heading && Object.hasOwn(sectionNames, heading[1].toLowerCase())
      ? sectionNames[heading[1].toLowerCase()] : '';
    if (title) sections.push({title, lines: heading?.[2] ? [heading[2]] : []});
    else sections[sections.length - 1].lines.push(line);
  }
  return sections;
}

function skillPattern(skill: string): RegExp {
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const family = skillAliases.get(skill.toLowerCase()) ?? [skill];
  return new RegExp('(?<![\\p{L}\\p{N}+#])(?:' + family.map(escape).join('|') + ')(?![\\p{L}\\p{N}+#])', 'iu');
}

const aliasGroups = [
  ['JavaScript', 'JS'], ['TypeScript', 'TS'], ['React', 'React.js', 'ReactJS'],
  ['Node.js', 'NodeJS'], ['PostgreSQL', 'Postgres'], ['AWS', 'Amazon Web Services'],
  ['CI/CD', 'continuous integration and delivery'], ['Microsoft Excel', 'Excel'],
];
const skillAliases = new Map(aliasGroups.flatMap(group => group.map(skill => [skill.toLowerCase(), group] as const)));
const knownSkills = [
  ...aliasGroups.map(group => group[0]), 'Python', 'Java', 'C++', 'C#', 'SQL', 'Git',
  'Docker', 'Linux', 'Kubernetes', 'Terraform', 'Azure', 'Google Cloud', 'Power BI',
  'Tableau', 'Figma', 'PyTorch', 'TensorFlow', 'scikit-learn', 'FastAPI', 'HTML', 'CSS',
  'REST APIs', 'data analysis', 'data visualization', 'data cleaning', 'statistical analysis',
  'user research', 'usability testing', 'prototyping', 'wireframing', 'accessibility',
  'stakeholder communication', 'project management', 'technical writing', 'market research',
  'content writing', 'SEO', 'customer support', 'financial modelling', 'accounting',
  'AutoCAD', 'SolidWorks', 'MATLAB', 'Arduino', 'embedded systems', 'PCB design',
  'unit testing', 'debugging', 'networking', 'version control',
];

function postingLines(description: string) {
  return description.split(/\r?\n|(?<=[.!?])\s+(?=[A-Z])|\s+•\s*/u)
    .map(line => line.trim().replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
}

function skillList(value: string) {
  return value.replace(/[.!?]$/, '').split(/[,;|]|\s+(?:and|or)\s+/i)
    .map(skill => skill.trim())
    .filter(skill => skill.length >= 1 && skill.length <= 85 && skill.split(/\s+/).length <= 10);
}

const transferableAreas = [
  ['Data and reporting', /\b(?:data|reports?|dashboards?|analytics|spreadsheets?|visualization|statistics|metrics)\b/i,
    'Name what you measured or cleaned, the tool you used, and what the output helped someone decide.'],
  ['Development and testing', /\b(?:software|web|apis?|application|testing|debugging|frontend|backend|automation|scripts?)\b/i,
    'Name the feature you implemented, how you tested it, and the result you observed.'],
  ['Design and research', /\b(?:design|research|prototype|prototyping|usability|interviews?|wireframes?)\b/i,
    'Describe the problem, your research or design method, and the decision your work informed.'],
  ['Coordination and communication', /\b(?:stakeholders?|communication|documentation|coordinate|coordination|planning|presentations?|writing)\b/i,
    'Name the deliverable or people you coordinated, your contribution, and the outcome.'],
] as const;

export function projectSkillGuidance(skill: string, projects: ProjectEntry[], projectExcerpts: string[] = []) {
  const pattern = skillPattern(skill);
  const area = transferableAreas.find(([, signal]) => signal.test(skill));
  const relatedExcerpt = area && projectExcerpts.find(line => !pattern.test(line) && area[1].test(line));
  const suggestions = projects.flatMap(project => {
    const context = [project.title, project.description, ...(project.technologies ?? [])].join(' ');
    if (/\b(?:no experience|never used|not familiar|planned|planning to learn|want to learn)\b/i.test(context)) return [];
    const direct = pattern.test(context);
    if (!direct && !area?.[1].test(context)) return [];
    return [{project, direct}];
  }).sort((a, b) => Number(b.direct) - Number(a.direct)).slice(0, 2);
  return {
    suggestions,
    relatedExcerpt,
    prompt: area?.[2] ?? 'Describe what you personally did, which tool or method you actually used, and what you produced or verified.',
  };
}

export function analyzeResumeFit(source: string, description: string, requiredSkills: string[] = []) {
  const requirementLines = postingLines(description);
  const explicit = requirementLines.flatMap(line => {
    const list = /^(?:(?:required|preferred|technical|key) skills|skills required|skills)\s*:\s*(.+)$/i.exec(line);
    return list ? skillList(list[1]) : [];
  });
  const prose = requirementLines.flatMap(line => {
    const match = /\b(?:experience (?:with|in|using)|proficien(?:cy|t) (?:in|with)|knowledge of|familiarity with|familiar with|understanding of|ability to|skilled in|comfortable with|competency in|must have|hands-on experience (?:with|in))\s+(.+)/i.exec(line);
    return match ? skillList(match[1].replace(/\s+(?:is|are) (?:required|preferred|essential|desirable)\b.*$/i, '')) : [];
  });
  const sections = resumeSections(source);
  const skills = new Map<string, {skill: string; listed: boolean; suggested?: boolean}>();
  for (const [values, listed] of [[requiredSkills.concat(explicit), true], [prose.concat(knownSkills.filter(skill => skillPattern(skill).test(description))), false]] as const) {
    for (const skill of values.filter(Boolean)) {
      const canonical = skillAliases.get(skill.toLowerCase())?.[0] ?? skill;
      if (!skills.has(canonical.toLowerCase())) skills.set(canonical.toLowerCase(), {skill: canonical, listed});
    }
  }

  // A short policy internship listing often provides dates but omits day-to-day work.
  // Treat these as preparation ideas, never as requirements published by the employer.
  if (/\b(?:public policy|policy (?:research|internship|sectors?))\b/i.test(description)) {
    for (const skill of ['Policy research', 'Data collection and analysis', 'Writing policy briefs']) {
      const key = skill.toLowerCase();
      if (!skills.has(key)) skills.set(key, {skill, listed: false, suggested: true});
    }
  }
  const evidence = [...skills.values()].map(({skill, listed, suggested}) => {
    const pattern = skillPattern(skill);
    const hits = sections.flatMap(section => section.lines.filter(line => pattern.test(line)
      && !/\b(?:no experience|no knowledge|never used|not familiar|want to learn|planning to learn)\b/i.test(line))
      .map(line => ({line, section: section.title})));
    const example = hits.find(hit => /^(?:Experience|Internships|Projects|Volunteering)$/.test(hit.section)) ?? hits[0];
    return {
      skill, listed, suggested,
      status: !example ? 'No resume evidence' : /^(?:Experience|Internships|Projects|Volunteering)$/.test(example.section)
        ? 'Experience or project mention' : 'Mention only',
      example: example?.line,
    };
  });
  const review = requirementLines.filter(line => /\b(?:degree|eligible|eligibility|graduat\w*|years? (?:of )?experience|authorization|availability|certif\w*|portfolio|must|minimum|preferred|qualifications)\b/i.test(line)).slice(0, 8);
  const responsibilities = requirementLines.filter(line =>
    /^(?:project topic:|(?:you will |interns will )?(?:build|develop|design|create|analyze|analyse|manage|maintain|support|prepare|write|conduct|coordinate|test|implement|document|deliver|assist|collaborate|evaluate|monitor|troubleshoot)\b)/i.test(line));
  const checklist = [...new Set([...responsibilities, ...review,
    ...requirementLines.filter(line => tokens(line).length >= 3)])].slice(0, 6);
  const projectExcerpts = sections.filter(section => section.title === 'Projects')
    .flatMap(section => section.lines).filter(line => tokens(line).length >= 4).slice(0, 20);
  const workEvidence = sections.filter(section => /^(?:Experience|Projects|Internships|Volunteering)$/.test(section.title))
    .flatMap(section => section.lines).filter(line => tokens(line).length >= 3);
  const taskEvidence = responsibilities.slice(0, 8).map(task => {
    const terms = new Set(tokens(task));
    const related = workEvidence.map(line => ({
      line,
      overlap: new Set(tokens(line).filter(term => terms.has(term))).size,
    })).filter(item => item.overlap >= 2).sort((a, b) => b.overlap - a.overlap)[0];
    return {task, excerpt: related?.line};
  });
  return {evidence, review, checklist, projectExcerpts, responsibilities, taskEvidence};
}

export function buildTailoredResume(source: string, description: string, requiredSkills: string[] = []) {
  const sections = resumeSections(source);
  const roleTerms = new Set(tokens(description));
  const score = (line: string) => new Set(tokens(line).filter(term => roleTerms.has(term))).size;
  const tidy = (line: string) => line.replace(/^[-*▪●]\s+/, '• ').replace(/^•\s*/, '• ')
    .replace(/^(• )I (?:was responsible for|helped with|worked on|assisted with) /i, match => match.replace(/I /i, ''))
    .replace(/^(• )Was responsible for /i, '$1Responsible for ')
    .replace(/^(• )helped with /i, '$1Assisted with ');
  const prioritizeBullets = (lines: string[]) => {
    const result: string[] = [];
    let bullets: string[] = [];
    const flush = (canSort: boolean) => {
      result.push(...(canSort ? bullets.sort((a, b) => score(b) - score(a)) : bullets));
      bullets = [];
    };
    for (const raw of lines) {
      const line = tidy(raw);
      // Wrapped PDF lines and sub-bullets can belong to the preceding bullet.
      // Keep their original order unless the entire run is self-contained.
      if (line.startsWith('• ')) bullets.push(line);
      else {
        flush(!line);
        result.push(line);
      }
    }
    flush(true);
    return result;
  };

  const format = (section: typeof sections[number]) => {
    const lines = prioritizeBullets(section.lines);
    if (section.title === 'Skills') {
      for (const [index, line] of lines.entries()) {
        if (!/[,;|]/.test(line)) continue;
        const category = /^([^:]+:\s*)(.+)$/.exec(line);
        const original = category?.[2] ?? line;
        const entries = original.split(/[,;|]/).map(item => item.trim()).filter(Boolean);
        lines[index] = (category?.[1] ?? '') + entries.sort((a, b) => score(b) - score(a)).join(', ');
      }
    }
    const body = lines.join('\n').trim().replace(/\n{3,}/g, '\n\n');
    return body ? [section.title.toUpperCase(), body].filter(Boolean).join('\n') : '';
  };

  const [header, ...body] = sections;
  const declaredSkills = body.filter(section => section.title === 'Skills')
    .flatMap(section => section.lines.flatMap(line => line.replace(/^[^:]+:\s*/, '').split(/[,;|]/)))
    .map(skill => skill.trim()).filter(skill => skill && skill.length <= 45 && !/[.!?]$/.test(skill));
  const relevantSkills = [...new Set(declaredSkills)].filter(skill => score(skill) > 0).slice(0, 5);
  if (relevantSkills.length && !body.some(section => /Summary|Objective/.test(section.title))) {
    body.unshift({title: 'Professional Summary', lines: ['Relevant skills include ' + relevantSkills.join(', ') + '.']});
  }
  const priority = (section: typeof header) => {
    if (/Summary|Objective/.test(section.title)) return 0;
    if (/Experience|Internships|Projects|Skills/.test(section.title)) return 1;
    return 2;
  };
  const relevance = (section: typeof header) => score(section.lines.join(' '));
  const target = [description, ...requiredSkills].join('\n');
  requiredSkills.forEach(skill => tokens(skill).forEach(term => roleTerms.add(term)));
  const draft = [header, ...body.sort((a, b) =>
    priority(a) - priority(b) || (priority(a) === 1 ? relevance(b) - relevance(a) : 0))]
    .map(format).filter(Boolean).join('\n\n');
  return {draft, fit: analyzeResumeFit(source, target, requiredSkills)};
}

export function renderResumeDocument(body: string): string {
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const [header, ...sections] = resumeSections(body);
  const [name = '', ...contact] = header.lines;
  const renderLines = (lines: string[]) => lines.filter(Boolean).map(line => {
    const bullet = line.startsWith('• ');
    return '<p' + (bullet ? ' class="bullet"' : '') + '>' + escape(line) + '</p>';
  }).join('');
  const main = sections.map(section => '<section><h2>' + escape(section.title) + '</h2>'
    + renderLines(section.lines) + '</section>').join('');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>Tailored resume</title><style>@page{size:A4;margin:15mm}*{box-sizing:border-box}'
    + 'body{max-width:178mm;margin:22px auto;padding:0 12px;color:#172033;font:11pt/1.4 Arial,sans-serif}'
    + 'h1{font-size:23pt;margin:0 0 6px}h2{font-size:11pt;text-transform:uppercase;letter-spacing:.05em;'
    + 'border-bottom:1px solid #a1afbf;padding-bottom:3px;margin:14px 0 5px;break-after:avoid}'
    + 'p{margin:3px 0;overflow-wrap:anywhere;break-inside:avoid}.bullet{padding-left:1em;text-indent:-1em}'
    + '@media print{body{margin:0;padding:0;max-width:none}}</style>'
    + '<header>' + (name ? '<h1>' + escape(name) + '</h1>' : '') + renderLines(contact) + '</header>'
    + '<main>' + main + '</main></html>';
}

const lightRewrites = [
  [/^helped with\b/i, 'Assisted with'],
  [/^worked together with\b/i, 'Collaborated with'],
  [/^took part in\b/i, 'Participated in'],
  [/^was in charge of\b/i, 'Was responsible for'],
  [/^made use of\b/i, 'Used'],
  [/^used (.+?) in order to\b/i, 'Used $1 to'],
] as const;

/** Change only a short phrase when the line contains job-relevant evidence. */
export function suggestWordingEdit(line: string, jobTerms: Set<string>) {
  const prefix = /^\s*(?:[•*–-]\s+)?/.exec(line)?.[0] ?? '';
  const body = line.slice(prefix.length);
  if (!tokens(body).some(term => jobTerms.has(term))) return null;
  for (const [pattern, replacement] of lightRewrites) {
    const match = pattern.exec(body);
    if (!match) continue;
    const after = match[0].replace(pattern, replacement);
    return {before: match[0], after};
  }
  return null;
}

export function wordingJobTerms(description: string): Set<string> {
  return new Set(tokens(description));
}

export type TailoringQuestion = { key: string; prompt: string; example?: string };

export function tailoringQuestions(fit: ReturnType<typeof analyzeResumeFit>): TailoringQuestion[] {
  const skillQuestions = fit.evidence.filter(item => !item.suggested && item.status !== 'Experience or project mention')
    .map(item => ({
      key: item.skill,
      prompt: item.example
        ? `Where have you used ${item.skill}, and what did you personally deliver?`
        : `Have you used ${item.skill} in a project, course or job? What did you personally do?`,
      example: item.example,
    }));
  const taskQuestions = fit.taskEvidence.filter(item => !item.excerpt).map(({task}) => ({
    key: task,
    prompt: 'Have you done comparable work? Describe your contribution and the result.',
    example: task,
  }));
  return [...taskQuestions.slice(0, 2), ...skillQuestions, ...taskQuestions.slice(2)].slice(0, 4);
}

export function confirmedResumeBullets(questions: TailoringQuestion[], answers: Record<string, string>) {
  return [...new Set(questions.flatMap(question => {
    const line = (answers[question.key] ?? '').trim().replace(/^[•*-]\s+/, '').replace(/\s+/g, ' ');
    return line.length >= 10 && !/^(?:no\b|none\b|n\/a\b|not yet\b|never\b|i (?:haven't|have not|don't|do not)\b)/i.test(line) ? [line] : [];
  }))];
}

export function resumeDraftFromText(source: string, edits: {paragraph: number; before: string; after: string; text: string}[], bullets: string[]) {
  const lines = source.split(/\r?\n/);
  for (const edit of edits) {
    if (lines[edit.paragraph] === edit.text) {
      lines[edit.paragraph] = edit.text.replace(edit.before, () => edit.after);
    }
  }
  const original = lines.join('\n').trim();
  return bullets.length ? original + '\n\nAdditional Relevant Experience\n' + bullets.map(line => '• ' + line).join('\n') : original;
}
