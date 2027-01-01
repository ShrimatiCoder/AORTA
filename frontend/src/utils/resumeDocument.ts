import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { suggestWordingEdit, wordingJobTerms } from './resumeTailoring';

const DOCUMENT = 'word/document.xml';
const WORD = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export type WordingChange = {
  paragraph: number;
  before: string;
  after: string;
  text: string;
};
export type WordingVersion = {
  format: 'wording-v1';
  fingerprint?: string;
  changes: WordingChange[];
  bullets?: string[];
  documentBase64?: string;
};

export async function snapshotWordDocument(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  return btoa(chunks.join(''));
}

export function restoreWordDocument(base64: string) {
  return new Blob([Uint8Array.from(atob(base64), char => char.charCodeAt(0))], {type: MIME});
}

function openDocx(bytes: Uint8Array) {
  let total = 0;
  const files = unzipSync(bytes, {filter: entry => {
    total += entry.originalSize;
    if (total > 32 * 1024 * 1024) throw new Error('This Word file is too large to edit in the browser.');
    return true;
  }});
  if (!files[DOCUMENT]) throw new Error('The Word document body is missing.');
  const xml = new DOMParser().parseFromString(strFromU8(files[DOCUMENT]), 'application/xml');
  const body = xml.getElementsByTagNameNS(WORD, 'body')[0];
  if (!body || xml.getElementsByTagName('parsererror').length) throw new Error('Could not read the Word document.');
  const paragraphs = Array.from(body.getElementsByTagNameNS(WORD, 'p'));
  return {files, xml, body, paragraphs};
}

function paragraphText(paragraph: Element) {
  return Array.from(paragraph.getElementsByTagNameNS(WORD, 't'))
    .filter(node => nearestParagraph(node) === paragraph)
    .map(node => node.textContent ?? '').join('');
}

function nearestParagraph(node: Element): Element | null {
  let parent = node.parentElement;
  while (parent && !(parent.localName === 'p' && parent.namespaceURI === WORD)) parent = parent.parentElement;
  return parent;
}

// Only edit a phrase at the start of a normal text run. Field codes, tracked
// changes, links, and phrases split across formatted runs stay untouched.
function editableStart(paragraph: Element) {
  if (paragraph.getElementsByTagNameNS(WORD, 'fldChar').length) return null;
  const first = Array.from(paragraph.getElementsByTagNameNS(WORD, 't'))
    .find(node => nearestParagraph(node) === paragraph && node.textContent?.trim());
  const run = first?.parentElement;
  if (run?.namespaceURI !== WORD || run.localName !== 'r' || run.parentElement !== paragraph) return null;
  return first ?? null;
}

export async function fingerprintDocx(bytes: ArrayBuffer) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
}

export function suggestDocxChanges(bytes: ArrayBuffer, description: string): WordingChange[] {
  const {paragraphs} = openDocx(new Uint8Array(bytes));
  const terms = wordingJobTerms(description);
  return paragraphs.flatMap((paragraph, index) => {
    const node = editableStart(paragraph);
    const text = paragraphText(paragraph);
    const change = suggestWordingEdit(text, terms);
    if (!node || !change || !node.textContent?.includes(change.before)) return [];
    return [{paragraph: index, text, ...change}];
  }).slice(0, 12);
}

export async function exportDocx(bytes: ArrayBuffer, version: WordingVersion) {
  if (!version.fingerprint || await fingerprintDocx(bytes) !== version.fingerprint) {
    throw new Error('The original Word file differs from the one used for these edits.');
  }
  const {files, xml, body, paragraphs} = openDocx(new Uint8Array(bytes));
  for (const change of version.changes) {
    const paragraph = paragraphs[change.paragraph];
    const node = paragraph && editableStart(paragraph);
    if (!node || paragraphText(paragraph) !== change.text || !node.textContent?.includes(change.before)) {
      throw new Error('An edit no longer matches the original Word document.');
    }
    node.textContent = node.textContent.replace(change.before, () => change.after);
  }
  if (version.bullets?.length) {
    const sectionProperties = Array.from(body.children).find(node => node.localName === 'sectPr');
    for (const [index, line] of ['Additional Relevant Experience', ...version.bullets].entries()) {
      const paragraph = xml.createElementNS(WORD, 'w:p');
      const run = xml.createElementNS(WORD, 'w:r');
      if (index === 0) {
        const properties = xml.createElementNS(WORD, 'w:rPr');
        properties.append(xml.createElementNS(WORD, 'w:b'));
        run.append(properties);
      }
      const text = xml.createElementNS(WORD, 'w:t');
      text.textContent = index === 0 ? line : '• ' + line;
      run.append(text);
      paragraph.append(run);
      body.insertBefore(paragraph, sectionProperties ?? null);
    }
  }
  files[DOCUMENT] = strToU8(new XMLSerializer().serializeToString(xml));
  return new Blob([zipSync(files)], {type: MIME});
}

export function readWordingVersion(body: string): WordingVersion | null {
  if (!body.startsWith('{"format":"wording-v1"')) return null;
  try {
    const value = JSON.parse(body) as WordingVersion;
    return (value.documentBase64 === undefined || typeof value.documentBase64 === 'string' && !!value.documentBase64)
      && (!value.bullets || Array.isArray(value.bullets) && value.bullets.every(line => typeof line === 'string'))
      && Array.isArray(value.changes) && value.changes.every(change =>
      Number.isSafeInteger(change.paragraph) && typeof change.before === 'string' && !!change.before
      && typeof change.after === 'string' && typeof change.text === 'string') ? value : null;
  } catch {
    return null;
  }
}

/** Create an editable Word copy from extracted text when no Word layout exists. */
export function wordFromResumeText(text: string) {
  const xml = new DOMParser().parseFromString(
    `<w:document xmlns:w="${WORD}"><w:body/></w:document>`, 'application/xml');
  const body = xml.getElementsByTagNameNS(WORD, 'body')[0];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const paragraph = xml.createElementNS(WORD, 'w:p');
    const properties = xml.createElementNS(WORD, 'w:pPr');
    const spacing = xml.createElementNS(WORD, 'w:spacing');
    spacing.setAttributeNS(WORD, 'w:after', line ? '65' : '105');
    properties.append(spacing);
    paragraph.append(properties);
    const run = xml.createElementNS(WORD, 'w:r');
    const style = xml.createElementNS(WORD, 'w:rPr');
    if (index === 0 || /^(?:summary|experience|education|skills|projects|certifications|additional relevant experience)$/i.test(line.trim())) {
      style.append(xml.createElementNS(WORD, 'w:b'));
    }
    const size = xml.createElementNS(WORD, 'w:sz');
    size.setAttributeNS(WORD, 'w:val', index === 0 ? '34' : '22');
    style.append(size);
    run.append(style);
    const content = xml.createElementNS(WORD, 'w:t');
    content.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
    content.textContent = line;
    run.append(content);
    paragraph.append(run);
    body.append(paragraph);
  }
  const files = {
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    [DOCUMENT]: strToU8(new XMLSerializer().serializeToString(xml)),
  };
  return new Blob([zipSync(files)], {type: MIME});
}
