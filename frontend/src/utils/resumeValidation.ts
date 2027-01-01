// Client-side resume validation. Mirrors the limits enforced server-side by the
// `resumes` bucket (5 MB, PDF/DOCX MIME types) and the `resumes` table CHECK constraints.

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export const RESUME_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const getResumeExtension = (fileName: string): string => {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot + 1).toLowerCase();
};

const startsWith = (bytes: Uint8Array, signature: number[]): boolean =>
  signature.every((b, i) => bytes[i] === b);

/**
 * Validate name, size and magic bytes. Returns the extension ('pdf' | 'docx')
 * or throws an Error with a user-facing message.
 */
export const validateResumeFile = (
  fileName: string,
  size: number,
  head: Uint8Array
): 'pdf' | 'docx' => {
  if (!fileName) throw new Error('Filename is required.');
  const ext = getResumeExtension(fileName);
  if (ext !== 'pdf' && ext !== 'docx') {
    throw new Error('Unsupported file type. Only PDF and DOCX are allowed.');
  }
  if (size <= 0) throw new Error('File is empty.');
  if (size > MAX_RESUME_BYTES) throw new Error('File exceeds 5 MB size limit.');

  // %PDF-  /  PK\x03\x04 (DOCX is a ZIP)
  if (ext === 'pdf' && !startsWith(head, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    throw new Error('Invalid PDF file signature.');
  }
  if (ext === 'docx' && !startsWith(head, [0x50, 0x4b, 0x03, 0x04])) {
    throw new Error('Invalid DOCX file signature.');
  }
  return ext;
};
