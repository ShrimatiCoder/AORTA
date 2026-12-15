// Pure text-extraction helpers (no network, no Supabase) so they can be unit tested.
import { Buffer } from "node:buffer";
import { getDocumentProxy } from "npm:unpdf@1.4.0";
import mammoth from "npm:mammoth@1.11.0";

export class ExtractionError extends Error {}

const startsWith = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);

export async function extractResumeText(bytes: Uint8Array, ext: string): Promise<string> {
  if (ext === "pdf") {
    if (!startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
      throw new ExtractionError("Invalid PDF file signature.");
    }
    try {
      const pdf = await getDocumentProxy(bytes);
      try {
        const pages: string[] = [];
        for (let index = 1; index <= pdf.numPages; index++) {
          const page = await pdf.getPage(index);
          const { items } = await page.getTextContent();
          pages.push(items.map(item => "str" in item
            ? item.str + (item.hasEOL ? "\n" : "")
            : "").join(""));
        }
        return normalize(pages.join("\n\n"));
      } finally {
        await pdf.destroy();
      }
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      if (/password/i.test(msg)) throw new ExtractionError("Encrypted PDF files are not supported.");
      throw new ExtractionError("Corrupted or invalid PDF document structure.");
    }
  }
  if (ext === "docx") {
    if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
      throw new ExtractionError("Invalid DOCX file signature.");
    }
    try {
      // Raw text includes paragraphs and table cell text; headers/footers are not included.
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      return normalize(value);
    } catch {
      throw new ExtractionError("Corrupted or invalid DOCX document structure.");
    }
  }
  throw new ExtractionError("Unsupported file extension.");
}

export function normalize(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function wordCount(text: string): number {
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}
