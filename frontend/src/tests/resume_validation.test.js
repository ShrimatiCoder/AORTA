import test from 'node:test';
import assert from 'node:assert/strict';
import { validateResumeFile, MAX_RESUME_BYTES } from '../utils/resumeValidation.ts';

const pdf = new TextEncoder().encode('%PDF-1.7');
const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);

test('accepts valid pdf and docx', () => {
  assert.equal(validateResumeFile('cv.PDF', 1000, pdf), 'pdf');
  assert.equal(validateResumeFile('cv.docx', 1000, zip), 'docx');
});

test('rejects wrong extension, empty and oversize files', () => {
  assert.throws(() => validateResumeFile('cv.txt', 10, pdf), /Unsupported/);
  assert.throws(() => validateResumeFile('cv.pdf', 0, pdf), /empty/);
  assert.throws(() => validateResumeFile('cv.pdf', MAX_RESUME_BYTES + 1, pdf), /5 MB/);
});

test('rejects files whose bytes do not match the extension', () => {
  assert.throws(() => validateResumeFile('cv.pdf', 10, zip), /PDF file signature/);
  assert.throws(() => validateResumeFile('cv.docx', 10, pdf), /DOCX file signature/);
});
