import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestResumeEdits,applyResumeEdits} from '../utils/resumeTailoring.ts';
test('reviewed suggestions use the source resume and preserve unsupported qualifications and context', () => {
  const source = 'Alex\nSkills: Excel, Python, SQL\n• Assisted with SQL reports during a two-week placement.';
  const edits = suggestResumeEdits(source, 'Python and SQL engineer with Kubernetes experience');
  assert.equal(edits.length,2);
  assert.deepEqual(edits[0].terms,['python','sql']);
  assert.equal(applyResumeEdits(source,[]),source);
  assert.equal(applyResumeEdits(source,[edits[0]]),source.replace('Excel, Python, SQL','Python, SQL, Excel'));
  assert.ok(applyResumeEdits(source,[edits[1]]).endsWith('• Assisted with SQL reports during a two-week placement.'));
  assert.equal(applyResumeEdits(source,edits).includes('Kubernetes'),false);
  assert.deepEqual(suggestResumeEdits(source,'Astronomy'),[]);
});

test('full resume keeps roles, dates, wrapped bullets and metrics while prioritizing relevant skills', async () => {
  const { buildTailoredResume } = await import('../utils/resumeTailoring.ts');
  const source = 'Jamie Patel\njamie@example.com\nSkills: Excel, Python\nExperience\nIntern | Example Ltd | 2025\n- Tracked tasks\n- Used Python to clean\n 250 records\nEducation\nB.Tech, 2026';
  const result = buildTailoredResume(source, 'Required skills: Python, Kubernetes\nA degree is required.');
  assert.match(result.draft, /Jamie Patel\njamie@example.com/);
  assert.match(result.draft, /Intern \| Example Ltd \| 2025\n• Tracked tasks\n• Used Python to clean\n250 records/);
  assert.match(result.draft, /SKILLS\nPython, Excel/);
  assert.match(result.draft, /EDUCATION\nB.Tech, 2026/);
  assert.doesNotMatch(result.draft, /Kubernetes/);
  assert.equal(result.fit.evidence.find(item => item.skill === 'Kubernetes').status, 'No resume evidence');
  assert.equal(result.fit.evidence.find(item => item.skill === 'Python').status, 'Experience or project mention');
  assert.ok(result.fit.review.includes('A degree is required.'));
});

test('portable resume export renders text safely and distinguishes aliases from substring matches', async () => {
  const { analyzeResumeFit, renderResumeDocument } = await import('../utils/resumeTailoring.ts');
  const result = analyzeResumeFit('Jamie\nSkills: JS, JavaScript, C++\nProjects\n- No experience with Docker',
    'Required skills: Java, JavaScript, C, C++, Docker');
  assert.deepEqual(result.evidence.map(({status}) => status), ['No resume evidence', 'Mention only', 'No resume evidence', 'Mention only', 'No resume evidence']);
  const html = renderResumeDocument('Jamie\nSkills\n<script>alert(1)</script>');
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('reads unfamiliar skills from posting prose when the resume has no matching skills', async () => {
  const { analyzeResumeFit } = await import('../utils/resumeTailoring.ts');
  const result = analyzeResumeFit('Experience\nHelped with event setup.',
    'We need proficiency in Workday and benefits administration. Prepare monthly staffing reports.');
  assert.deepEqual(result.evidence.map(item => item.skill), ['Workday', 'benefits administration']);
  assert.ok(result.evidence.every(item => item.status === 'No resume evidence'));
  assert.equal(result.checklist[0], 'Prepare monthly staffing reports.');
});

test('project guidance distinguishes a named tool from related experience', async () => {
  const { projectSkillGuidance } = await import('../utils/resumeTailoring.ts');
  const projects = [
    {id: 'reports', title: 'Reporting dashboard', description: 'Cleaned survey data and built dashboards.', technologies: ['Excel']},
    {id: 'ux', title: 'Accessibility study', description: '', technologies: ['Figma']},
  ];
  assert.deepEqual(projectSkillGuidance('Figma', projects).suggestions.map(s => [s.project.id, s.direct]), [['ux', true]]);
  assert.deepEqual(projectSkillGuidance('data visualization', projects).suggestions.map(s => [s.project.id, s.direct]), [['reports', false]]);
  assert.deepEqual(projectSkillGuidance('Kubernetes', projects).suggestions, []);
});

test('sparse policy listing offers preparation ideas without labeling them requirements', async () => {
  const { analyzeResumeFit } = await import('../utils/resumeTailoring.ts');
  const result = analyzeResumeFit('Projects\nCollected survey data for a campus project.',
    'Apply to intern with NITI Aayog across policy sectors. This listing covers the December application window.');
  assert.deepEqual(result.evidence.map(item => item.skill), ['Policy research', 'Data collection and analysis', 'Writing policy briefs']);
  assert.ok(result.evidence.every(item => item.suggested && !item.listed));
});

test('sparse posting gets a project-specific question once a topic is supplied', async () => {
  const { analyzeResumeFit, tailoringQuestions, confirmedResumeBullets, resumeDraftFromText } = await import('../utils/resumeTailoring.ts');
  const resume = 'Jamie\nProjects\nBuilt a survey dashboard using Excel.';
  const posting = 'External students can apply for faculty-listed topics.';
  assert.equal(tailoringQuestions(analyzeResumeFit(resume, posting)).length, 0);
  const fit = analyzeResumeFit(resume, posting + '\nProject topic: Build a satellite image classification pipeline.\nSkills: PyTorch, QGIS');
  const questions = tailoringQuestions(fit);
  assert.ok(questions.some(question => question.prompt.includes('PyTorch')));
  assert.ok(questions.some(question => question.example?.includes('satellite image')));
  const bullets = confirmedResumeBullets(questions, {PyTorch: 'Trained a classifier on 400 labeled images for a class project.', QGIS: 'No, I have not used it.'});
  assert.deepEqual(bullets, ['Trained a classifier on 400 labeled images for a class project.']);
  assert.equal(resumeDraftFromText(resume, [], bullets), resume + '\n\nAdditional Relevant Experience\n• ' + bullets[0]);
});
