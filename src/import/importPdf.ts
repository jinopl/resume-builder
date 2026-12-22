import { emptyResume, ResumeSchema, type Resume } from '../schema/resume';
import { cleanResume } from '../lib/clean';
import { extractLines } from './extract';
import { parseResumeText } from './parse';

export type PdfImportResult =
  | { ok: true; resume: Resume; found: string[]; skipped: string[] }
  | { ok: false; error: string };

const MAX_PDF_BYTES = 10 * 1024 * 1024;

/**
 * Read an existing resume PDF in the browser and fill in what can be recognised.
 * Design settings (template, colour, font) are kept; the cover letter and photo are
 * kept too unless the current data is an example.
 */
export async function importPdfFile(file: File, current: Resume, currentIsExample: boolean): Promise<PdfImportResult> {
  if (file.size > MAX_PDF_BYTES) return { ok: false, error: 'That PDF is too large to be a resume (limit 10 MB).' };

  let lines;
  try {
    lines = await extractLines(new Uint8Array(await file.arrayBuffer()));
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === 'PasswordException') {
      return { ok: false, error: 'This PDF is password-protected. Save a copy without a password and try again.' };
    }
    console.error(err);
    return { ok: false, error: `“${file.name}” couldn’t be read as a PDF.` };
  }

  const chars = lines.reduce((n, l) => n + l.text.replace(/\s/g, '').length, 0);
  if (chars < 80) {
    return {
      ok: false,
      error:
        'This PDF has no text to read. It is probably a scanned image or a photo. Try the PDF your word processor or LinkedIn saves, or type your details in.',
    };
  }

  const { fields, skipped } = parseResumeText(lines);
  const base = currentIsExample ? emptyResume() : current;
  const meta = currentIsExample
    ? { ...base.meta, template: current.meta.template, color: current.meta.color, font: current.meta.font }
    : current.meta;
  const image = currentIsExample ? undefined : current.basics.image;

  const parsed = ResumeSchema.safeParse(
    cleanResume({
      ...emptyResume(),
      ...fields,
      basics: { ...fields.basics, ...(image ? { image } : {}) },
      meta,
    }),
  );
  if (!parsed.success) {
    console.error(parsed.error);
    return { ok: false, error: 'Something went wrong while reading this PDF.' };
  }
  const resume = parsed.data;

  const found: string[] = [];
  const b = resume.basics;
  const contact = [b.name && 'name', b.email && 'email', b.phone && 'phone'].filter(Boolean);
  if (contact.length) found.push(contact.join(', '));
  const count = (n: number, one: string, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : '');
  found.push(
    ...[
      b.summary ? 'summary' : '',
      count(resume.work.length, 'job'),
      count(resume.education.length, 'education entry', 'education entries'),
      count(resume.projects.length, 'project'),
      resume.skills.length ? 'skills' : '',
      count(resume.certificates.length, 'certification'),
      count(resume.awards.length, 'award'),
      resume.languages.length ? 'languages' : '',
    ].filter(Boolean),
  );
  if (found.length < 2) {
    return {
      ok: false,
      error:
        'Very little could be recognised in this PDF (a design-heavy layout reads badly). Your current data is unchanged.',
    };
  }
  // "HOBBIES" → "Hobbies" for the message.
  const tidy = (t: string) => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);
  return { ok: true, resume, found, skipped: skipped.map(tidy) };
}
