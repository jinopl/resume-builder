import type {
  Award,
  Basics,
  Certificate,
  Education,
  Language,
  Profile,
  Project,
  Resume,
  SectionKey,
  Skill,
  Work,
} from '../schema/resume';
import type { TextLine } from './extract';

/**
 * Best-effort mapping of resume text to JSON Resume fields. Rules only (no AI, nothing
 * leaves the browser), so it is right most of the time for ordinary one-column resumes
 * and the user checks the rest.
 */

export type ImportedFields = Pick<
  Resume,
  'basics' | 'work' | 'education' | 'projects' | 'skills' | 'certificates' | 'awards' | 'languages'
>;

export interface ParsedText {
  fields: ImportedFields;
  /** Headings found that the app has no section for (e.g. "Hobbies"). */
  skipped: string[];
}

// ---------------------------------------------------------------- headings

type HeadingKey = SectionKey | 'personal' | 'other';

const HEADINGS: Record<HeadingKey, string[]> = {
  summary: [
    'summary', 'professional summary', 'profile', 'professional profile', 'profile summary', 'about',
    'about me', 'objective', 'career objective', 'career summary', 'executive summary', 'personal statement',
    'overview', 'professional overview', 'introduction',
  ],
  work: [
    'experience', 'work experience', 'professional experience', 'employment', 'employment history',
    'work history', 'career history', 'relevant experience', 'internship', 'internships',
    'internship experience', 'experience & internships', 'work experience & internships', 'industry experience',
    'professional background', 'experience summary',
  ],
  education: [
    'education', 'academic background', 'academics', 'academic qualifications', 'academic qualification',
    'educational qualifications', 'educational qualification', 'qualifications', 'education & training',
    'educational background', 'academic details', 'academic profile', 'education details',
  ],
  projects: [
    'projects', 'project', 'academic projects', 'personal projects', 'key projects', 'project experience',
    'selected projects', 'major projects', 'projects undertaken', 'side projects',
  ],
  skills: [
    'skills', 'technical skills', 'key skills', 'core skills', 'core competencies', 'competencies',
    'skills & tools', 'tools', 'technologies', 'skills summary', 'areas of expertise', 'expertise', 'it skills',
    'soft skills', 'skill set', 'skillset', 'technical expertise', 'tools & technologies', 'technical proficiency',
    'computer skills', 'professional skills', 'skills & abilities', 'skills & interests',
  ],
  certificates: [
    'certifications', 'certification', 'certificates', 'licenses & certifications', 'certifications & licenses',
    'courses', 'courses & certifications', 'certifications & courses', 'training', 'trainings',
    'training & certifications', 'professional certifications', 'online courses',
  ],
  awards: [
    'awards', 'honors', 'honours', 'achievements', 'awards & achievements', 'achievements & awards',
    'honors & awards', 'honours & awards', 'awards & honors', 'awards & honours', 'accomplishments',
    'key achievements', 'recognition', 'recognitions',
  ],
  languages: ['languages', 'language skills', 'languages known', 'language proficiency', 'language'],
  personal: ['personal details', 'personal information', 'personal info', 'personal profile', 'contact',
    'contact details', 'contact information', 'contact me', 'details'],
  other: [
    'interests', 'hobbies', 'hobbies & interests', 'interests & hobbies', 'volunteer', 'volunteering',
    'volunteer experience', 'references', 'publications', 'extracurricular activities', 'extra curricular activities',
    'extra-curricular activities', 'activities', 'declaration', 'positions of responsibility', 'leadership',
    'leadership experience', 'strengths', 'co-curricular activities', 'conferences', 'research', 'patents',
    'affiliations', 'memberships', 'professional memberships',
  ],
};

const HEADING_LOOKUP = new Map<string, HeadingKey>();
for (const [key, names] of Object.entries(HEADINGS) as [HeadingKey, string[]][]) {
  for (const n of names) HEADING_LOOKUP.set(n, key);
}

function normHeading(text: string): string {
  let t = text.replace(/\t/g, ' ').trim();
  // Letter-spaced headings: "E X P E R I E N C E".
  if (/^(\S ){3,}\S$/.test(t)) t = t.replace(/ /g, '');
  return t
    .toLowerCase()
    .replace(/\band\b/g, '&')
    .replace(/[^a-z&\- ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function headingOf(text: string): HeadingKey | null {
  if (text.length > 45) return null;
  return HEADING_LOOKUP.get(normHeading(text)) ?? null;
}

// ---------------------------------------------------------------- dates

const MONTH_RE =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const ONE_DATE = `(?:(?:${MONTH_RE})\\.?,?\\s*'?\\d{2,4}|\\d{1,2}\\s*[/.-]\\s*\\d{4}|\\d{4}\\s*[/.-]\\s*\\d{1,2}(?!\\d)|(?:19|20)\\d{2})`;
const ONGOING = 'present|current(?:ly)?|now|ongoing|till date|to date|today|pursuing|expected';
const RANGE_RE = new RegExp(
  `(${ONE_DATE})\\s*(?:–|—|-|−|to|until|till)\\s*(${ONE_DATE}|${ONGOING})`,
  'i',
);
const SINGLE_RE = new RegExp(`(${ONE_DATE})`, 'i');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "Mar 2021" → "2021-03", "03/2021" → "2021-03", "2021" → "2021". Unknown → undefined. */
export function toIsoDate(raw: string): string | undefined {
  const t = raw.trim().toLowerCase();
  let m = new RegExp(`^(${MONTH_RE})\\.?,?\\s*'?(\\d{2,4})$`).exec(t);
  if (m) {
    const month = MONTHS.indexOf(m[1].slice(0, 3)) + 1;
    let year = Number(m[2]);
    if (m[2].length === 2) year += year > 50 ? 1900 : 2000;
    if (m[2].length === 3) return undefined;
    return validYear(year) ? `${year}-${String(month).padStart(2, '0')}` : undefined;
  }
  m = /^(\d{1,2})\s*[/.-]\s*(\d{4})$/.exec(t);
  if (m) return monthYear(Number(m[2]), Number(m[1]));
  m = /^(\d{4})\s*[/.-]\s*(\d{1,2})$/.exec(t);
  if (m) return monthYear(Number(m[1]), Number(m[2]));
  m = /^(\d{4})$/.exec(t);
  if (m) return validYear(Number(m[1])) ? m[1] : undefined;
  return undefined;
}

function validYear(y: number) {
  return y >= 1950 && y <= 2100;
}

function monthYear(year: number, month: number) {
  if (!validYear(year) || month < 1 || month > 12) return undefined;
  return `${year}-${String(month).padStart(2, '0')}`;
}

interface DateHit {
  start?: string;
  end?: string;
  /** The matched text, removed from the line. */
  match: string;
}

function findRange(text: string): DateHit | null {
  const m = RANGE_RE.exec(text);
  if (m) {
    const start = toIsoDate(m[1]);
    if (start) {
      const ongoing = new RegExp(`^(${ONGOING})$`, 'i').test(m[2].trim());
      return { start, end: ongoing ? undefined : toIsoDate(m[2]), match: m[0] };
    }
  }
  return null;
}

/** A range, or a single date (a graduation year, a certificate date). */
function findDate(text: string): DateHit | null {
  const range = findRange(text);
  if (range) return range;
  const m = SINGLE_RE.exec(text);
  if (!m) return null;
  const iso = toIsoDate(m[1]);
  return iso ? { end: iso, match: m[0] } : null;
}

/** "12/03/2002", "12 March 2002", "March 12, 2002", "2002-03-12" → "2002-03-12" (day first, as in India). */
function toIsoDay(raw: string): string | undefined {
  const t = raw.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1');
  const pad = (n: number) => String(n).padStart(2, '0');
  const ok = (y: number, mo: number, d: number) =>
    validYear(y) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(mo)}-${pad(d)}` : undefined;
  let m = /^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})/.exec(t);
  if (m) return ok(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return ok(Number(m[1]), Number(m[2]), Number(m[3]));
  m = new RegExp(`^(\\d{1,2})[\\s-]*(${MONTH_RE})[a-z]*\\.?[\\s,-]*(\\d{4})`).exec(t);
  if (m) return ok(Number(m[3]), MONTHS.indexOf(m[2].slice(0, 3)) + 1, Number(m[1]));
  m = new RegExp(`^(${MONTH_RE})[a-z]*\\.?\\s*(\\d{1,2}),?\\s*(\\d{4})`).exec(t);
  if (m) return ok(Number(m[3]), MONTHS.indexOf(m[1].slice(0, 3)) + 1, Number(m[2]));
  return undefined;
}

// ---------------------------------------------------------------- contact details

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(?:\+?\(?\d[\d ().-]{7,}\d)/g;
const URL_RE =
  /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|io|dev|me|net|org|co|app|page|site|xyz|tech|ai|info|blog|us|uk|ca)(?:\/[^\s|,;)]*)?/gi;

function findPhone(text: string): string | undefined {
  for (const m of text.matchAll(PHONE_RE)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) continue;
    // Not a date range like "2018 - 2022 2023".
    if (/^(19|20)\d{2}\D+(19|20)\d{2}/.test(m[0])) continue;
    return m[0].trim();
  }
  return undefined;
}

function findUrls(text: string): string[] {
  const withoutEmails = text.replace(new RegExp(EMAIL_RE.source, 'g'), ' ');
  return [...withoutEmails.matchAll(URL_RE)]
    .map((m) => m[0].replace(/[.)\]]+$/, ''))
    // "Node.js"-style tech names don't match the TLD list; skip capitalised words like "ASP.NET".
    .filter((u) => u === u.toLowerCase() || /^https?:|^www\./i.test(u) || u.includes('/'));
}

function withScheme(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function toProfile(url: string): Profile | null {
  const m = /(linkedin\.com\/in|github\.com|gitlab\.com|behance\.net|dribbble\.com|twitter\.com|x\.com|medium\.com)\/@?([\w.-]+)/i.exec(url);
  if (!m) return null;
  const host = m[1].toLowerCase();
  const network = host.startsWith('linkedin')
    ? 'LinkedIn'
    : host.startsWith('github')
      ? 'GitHub'
      : host.startsWith('gitlab')
        ? 'GitLab'
        : host.startsWith('behance')
          ? 'Behance'
          : host.startsWith('dribbble')
            ? 'Dribbble'
            : host.startsWith('medium')
              ? 'Medium'
              : 'X';
  return { network, username: m[2], url: withScheme(url.replace(/^https?:\/\//i, '').replace(/^www\./i, '')) };
}

function isContactish(text: string) {
  return EMAIL_RE.test(text) || !!findPhone(text) || findUrls(text).length > 0;
}

// ---------------------------------------------------------------- lines and parts

// Includes characters that symbol-font bullets (Wingdings, Symbol) often come out as: § Ø Ï ü ¨ Ÿ.
const BULLET_RE = /^\s*(?:[•●▪◦‣∙·■□➢►▶✓✔*\uE000-\uF8FF]|[§ØÏü¨Ÿ](?=\s?[\p{Lu}\d])|[-–](?=\s)|o(?=\s{1,3}[A-Z]))\s*/u;

function isBullet(text: string) {
  return BULLET_RE.test(text);
}

function stripBullet(text: string) {
  return text.replace(BULLET_RE, '').trim();
}

function clean(text: string) {
  return text.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Split an entry line into its parts: at tabs (wide gaps), " | ", " — ", " – ", " · ", " • ". */
function parts(text: string): string[] {
  return text
    .split(/\t|\s+[|•·]\s+|\s+[—–]\s+|\s+-\s+/)
    .map((p) => p.replace(/^[,|·•\s]+|[,|·•\s]+$/g, '').trim())
    .filter(Boolean);
}

const LOCATION_RE = /^(remote|hybrid|on-?site|work from home|wfh)$|^[A-Z][A-Za-z.' -]{1,30},\s*[A-Z][A-Za-z.' -]{1,30}(,\s*[A-Z][A-Za-z.' -]{1,30})?$/;

function isLocation(text: string) {
  return LOCATION_RE.test(text.trim()) && text.split(/\s+/).length <= 6;
}

const PAGE_FOOTER_RE = /^(page\s*)?\d+\s*(of|\/)\s*\d+$/i;

// ---------------------------------------------------------------- main

export function parseResumeText(lines: TextLine[]): ParsedText {
  lines = lines.filter((l) => !PAGE_FOOTER_RE.test(l.text.trim()));
  colRight.clear();
  for (const l of lines) {
    const k = `${l.page}:${l.col}`;
    colRight.set(k, Math.max(colRight.get(k) ?? 0, l.x1));
  }
  const { name, label } = findName(lines);

  // Split the text into a header and sections. "Skills: Java, Python" counts as a heading plus a line.
  type Section = { key: HeadingKey; title: string; heading: TextLine; lines: TextLine[] };
  const sections: Section[] = [];
  const header: TextLine[] = [];
  let current: Section | null = null;
  let prev: TextLine | null = null;
  for (const line of lines) {
    if (line === name || line === label) continue;
    // A new column starts outside any section (a sidebar ends where the main column begins).
    if (prev && line.col !== prev.col) current = null;
    prev = line;
    const text = clean(line.text);
    let key = headingOf(text.replace(/[:\-–]\s*$/, ''));
    let rest: string | null = null;
    if (!key && current?.key !== 'skills' && !TECH_RE.test(text)) {
      const m = /^([A-Za-z &]{3,40}):\s*(.+)$/.exec(text);
      const k = m ? headingOf(m[1]) : null;
      // Only for sections where an inline list makes sense (not "Experience: 5 years").
      if (m && k && ['skills', 'languages', 'summary', 'other'].includes(k)) {
        key = k;
        rest = m[2];
      }
    }
    // A smaller or lower-case "heading" under a real one is a sub-label (e.g. "Languages" inside Skills).
    if (key && !rest && current && isSubLabel(line, current.heading)) key = null;
    if (key) {
      const outer: Section | null = current;
      current = { key, title: text.replace(/[:\-–]\s*$/, '').split(':')[0].trim(), heading: line, lines: [] };
      sections.push(current);
      if (rest) {
        current.lines.push({ ...line, text: rest });
        // "Languages Known: …" inside Personal details: the next line belongs to Personal details again.
        if (outer && (outer.key === 'personal' || outer.key === 'other')) current = outer;
      }
    } else if (current) {
      current.lines.push(line);
    } else {
      header.push(line);
    }
  }

  const basics = parseBasics(lines, header, sections.filter((s) => s.key === 'personal').flatMap((s) => s.lines));
  if (name) basics.name = nameCase(clean(name.text));
  if (label) basics.label = clean(label.text);
  const fields: ImportedFields = {
    basics,
    work: [],
    education: [],
    projects: [],
    skills: [],
    certificates: [],
    awards: [],
    languages: [],
  };
  const skipped: string[] = [];

  for (const sec of sections) {
    switch (sec.key) {
      case 'summary': {
        const text = joinParagraph(sec.lines);
        if (text) basics.summary = basics.summary ? `${basics.summary} ${text}` : text;
        break;
      }
      case 'work':
        fields.work.push(...entries(sec.lines).map(toWork));
        break;
      case 'education':
        fields.education.push(...entries(sec.lines).map(toEducation));
        break;
      case 'projects':
        fields.projects.push(...entries(sec.lines).map(toProject));
        break;
      case 'skills':
        fields.skills.push(...toSkills(sec.lines));
        break;
      case 'certificates':
        fields.certificates.push(...logicalLines(sec.lines).map(toCertificate));
        break;
      case 'awards':
        fields.awards.push(...logicalLines(sec.lines).map(toAward));
        break;
      case 'languages':
        fields.languages.push(...toLanguages(sec.lines));
        break;
      case 'personal':
        break;
      case 'other':
        if (sec.lines.length) skipped.push(sec.title);
        break;
    }
  }

  // No summary heading: a long paragraph in the header is probably the summary.
  if (!basics.summary) {
    const i = header.findIndex((l) => clean(l.text).length > 70 && !isContactish(l.text));
    if (i >= 0) {
      const para = [header[i]];
      for (const l of header.slice(i + 1)) {
        if (l.col !== header[i].col || Math.abs(l.size - header[i].size) > 0.3 || isContactish(l.text)) break;
        para.push(l);
      }
      basics.summary = joinParagraph(para);
    }
  }

  return { fields, skipped };
}

// ---------------------------------------------------------------- basics

/** The name is the biggest name-like text on page 1; the label is the short line right after it. */
function findName(all: TextLine[]): { name?: TextLine; label?: TextLine } {
  const nameLike = (l: TextLine) => {
    const t = clean(l.text);
    return (
      t.length >= 3 &&
      t.length <= 40 &&
      !/[@\d:/|]/.test(t) &&
      t.split(' ').length <= 5 &&
      !headingOf(t) &&
      /^[\p{L}][\p{L}.' -]+$/u.test(t)
    );
  };
  const page1 = all.filter((l) => l.page === 1);
  // Body text size: the most common size on the page. A name is clearly bigger.
  const counts = new Map<number, number>();
  for (const l of page1) counts.set(Math.round(l.size), (counts.get(Math.round(l.size)) ?? 0) + 1);
  const body = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
  const name = page1.filter(nameLike).sort((a, b) => b.size - a.size)[0];
  if (!name || name.size < body * 1.3) {
    // No big text: fall back to the first name-like line at the top.
    const first = page1.slice(0, 4).find(nameLike);
    return first ? { name: first, label: labelAfter(all, first) } : {};
  }
  return { name, label: labelAfter(all, name) };
}

function labelAfter(all: TextLine[], name: TextLine): TextLine | undefined {
  const next = all[all.indexOf(name) + 1];
  if (!next || next.col !== name.col) return undefined;
  const t = clean(next.text);
  if (headingOf(t) || isContactish(t) || isLocation(t) || /\d{4}/.test(t)) return undefined;
  return t.length <= 70 && t.split(' ').length <= 10 && !/[.!?]$/.test(t) ? next : undefined;
}

/** ALL CAPS names become Title Case. */
function nameCase(t: string) {
  return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase()) : t;
}

function isUpper(t: string) {
  return t === t.toUpperCase() && t !== t.toLowerCase();
}

function isSubLabel(line: TextLine, heading: TextLine) {
  if (line.size < heading.size - 0.3) return true;
  return isUpper(clean(heading.text)) && !isUpper(clean(line.text)) && line.size <= heading.size + 0.3;
}

function parseBasics(all: TextLine[], header: TextLine[], personal: TextLine[]): Basics {
  const basics: Basics = {};
  const firstPage = all.filter((l) => l.page === 1);
  const headerText = [...header, ...personal].map((l) => l.text).join('\n');
  const allText = all.map((l) => l.text).join('\n');

  basics.email = (EMAIL_RE.exec(headerText) ?? EMAIL_RE.exec(allText))?.[0];
  basics.phone = findPhone(headerText) ?? findPhone(firstPage.slice(0, 25).map((l) => l.text).join('\n'));

  // Links: LinkedIn/GitHub etc. anywhere become profiles; another link in the header is the website.
  const profiles: Profile[] = [];
  for (const url of findUrls(allText)) {
    const p = toProfile(url);
    if (p && !profiles.some((q) => q.network === p.network)) profiles.push(p);
  }
  if (profiles.length) basics.profiles = profiles;
  const site = findUrls(headerText).find((u) => !toProfile(u));
  if (site) basics.url = withScheme(site);

  // Location: a "City, Region" part of a header or personal-details line.
  for (const line of [...header, ...personal]) {
    for (const part of parts(line.text)) {
      const p = part.replace(/^(address|location|city)\s*:\s*/i, '');
      if (!isContactish(p) && isLocation(p) && !/^(remote|hybrid)/i.test(p)) {
        const [city, region, country] = p.split(',').map((s) => s.trim());
        basics.location = { city, region, ...(country ? { countryCode: country } : {}) };
        break;
      }
    }
    if (basics.location) break;
  }

  // Date of birth (common on Indian resumes).
  const dob = /(?:date of birth|d\.?\s?o\.?\s?b\.?|born)\s*[:\-–]?\s*([^\n|]+)/i.exec(allText);
  if (dob) {
    const iso = toIsoDay(dob[1]);
    if (iso) basics.birthDate = iso;
  }
  return basics;
}

// ---------------------------------------------------------------- paragraphs and list lines

function joinParagraph(lines: TextLine[]): string {
  return lines
    .map((l) => stripBullet(clean(l.text)))
    .filter(Boolean)
    .join(' ')
    .replace(/(\w)- (\w)/g, '$1$2')
    .trim();
}

/** Right edge of the text in each page column, set per parse ("page:col" → x). */
const colRight = new Map<string, number>();

/** Lines of a list section, with wrapped lines joined back onto their item. */
function logicalLines(lines: TextLine[]): string[] {
  const out: string[] = [];
  let prev: TextLine | null = null;
  let above: TextLine | null = null;
  for (const line of lines) {
    // Keep tabs: they separate cells ("English ⇥ Fluent") and skill chips.
    const text = line.text.replace(/[ \u00a0]+/g, ' ').trim();
    const bullet = isBullet(text);
    const body = stripBullet(text);
    if (!body) continue;
    const last = out[out.length - 1];
    // The previous line ran to the edge, so this one is the rest of it.
    const firstWord = body.split(/\s/)[0].length;
    const right = colRight.get(`${line.page}:${line.col}`) ?? Infinity;
    const full =
      !!above &&
      above.size === line.size &&
      !/\t/.test(above.text + line.text) &&
      !/[.!?]$/.test(above.text.trim()) &&
      above.x1 + (firstWord + 1) * line.size * 0.55 > right;
    const wraps: boolean =
      !!prev &&
      !bullet &&
      (/^[a-z(&]/.test(body) || /[,&(/–-]$/.test(last) || (line.x > prev.x + 4 && line.x >= prev.textX - 2) || full);
    // Smaller text right under an item is its detail line (an issuer, or the list under a skill group).
    const detail = !!prev && !bullet && !wraps && line.size < prev.size - 0.3;
    if (wraps && out.length) out[out.length - 1] += ` ${body}`;
    else if (detail && out.length) out[out.length - 1] += /:/.test(last) ? `, ${body}` : `: ${body}`;
    else out.push(body);
    if (!wraps && !detail) prev = line;
    above = line;
  }
  return out;
}

function splitList(text: string): string[] {
  return text
    .split(/\s*[,;|•·]\s*|\s{2,}|\t/)
    .map((s) => s.replace(/^and\s+/i, '').replace(/\.$/, '').trim())
    .filter((s) => s && s.length <= 60);
}

function toSkills(lines: TextLine[]): Skill[] {
  const skills: Skill[] = [];
  const items = logicalLines(lines);
  for (let i = 0; i < items.length; i++) {
    let line = items[i];
    // A short group name on its own line, then its list: "Frameworks" / "React, Node.js".
    const next = items[i + 1];
    if (next && !/[:,\t]/.test(line) && line.split(' ').length <= 3 && /[,\t]/.test(next) && !/:/.test(next)) {
      line = `${line}: ${next}`;
      i++;
    }
    const m = /^([^:]{1,40}):\s*(.+)$/.exec(line);
    if (m) skills.push({ name: m[1].trim(), keywords: splitList(m[2]) });
    else {
      const keywords = splitList(line);
      if (keywords.length) skills.push({ keywords });
    }
  }
  // Many one-word lines (a column of skills) read better as one list.
  if (skills.length > 3 && skills.every((s) => !s.name && (s.keywords?.length ?? 0) <= 2)) {
    return [{ keywords: skills.flatMap((s) => s.keywords ?? []) }];
  }
  return skills;
}

const FLUENCY_RE =
  /^(native|fluent|bilingual|professional|full professional|limited working|working|conversational|intermediate|basic|beginner|elementary|advanced|proficient|mother tongue|read|write|speak|[abc][12])(\b.*)?$/i;

function toLanguages(lines: TextLine[]): Language[] {
  const items = logicalLines(lines).flatMap((l) => {
    // "English ⇥ Fluent" or "Fluent ⇥ English" (a right-aligned level).
    const cells = l.split('\t').map((c) => c.trim()).filter(Boolean);
    if (cells.length === 2) {
      const lv = cells.findIndex((c) => FLUENCY_RE.test(c));
      if (lv >= 0) return [`${cells[1 - lv]} (${cells[lv]})`];
    }
    // Keep "English (Fluent), Hindi (Native)" pairs together while splitting on commas.
    return l.split(/\s*[,;|•·]\s*(?![^(]*\))|\t/);
  });
  const out: Language[] = [];
  for (const raw of items) {
    const item = raw.trim();
    if (!item) continue;
    const m = /^(.+?)\s*(?:\((.+?)\)|[:–—-]\s*(.+))$/.exec(item);
    const language = (m ? m[1] : item).trim();
    const fluency = m ? (m[2] ?? m[3])?.trim() : undefined;
    if (language.length > 30 || /\d/.test(language)) continue;
    out.push(fluency ? { language, fluency } : { language });
  }
  return out;
}

/** "AWS Certified Developer — Amazon (2023)" → name, issuer, date. */
function splitTitled(line: string): { title: string; by?: string; date?: string; url?: string } {
  let text = line;
  const date = findDate(text);
  if (date) text = text.replace(date.match, ' ');
  const url = findUrls(text)[0];
  if (url) text = text.replace(url, ' ');
  text = text.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').replace(/[\s,|–—-]+$/, '').trim();
  // Split at the last strong separator: " — ", then ": ", " | ", a tab, " – " / " - ", then "by"/"from".
  let title = text;
  let by: string | undefined;
  for (const sep of [/\s+—\s+/g, /:\s+/g, /\s+\|\s+/g, /\t/g, /\s+[–-]\s+/g, /\s+(?:issued by|awarded by|by|from)\s+/gi]) {
    const all = [...text.matchAll(sep)];
    const m = all[all.length - 1];
    if (m && m.index) {
      title = text.slice(0, m.index);
      by = text.slice(m.index + m[0].length);
      break;
    }
  }
  // Last resort: "Certified Scrum Product Owner (CSPO), Scrum Alliance": a short issuer after the last comma.
  if (by === undefined) {
    const m = /^(.+),\s*([^,]+)$/.exec(text);
    if (m && m[2].split(/\s+/).length <= 4 && m[1].length > m[2].length) [title, by] = [m[1], m[2]];
  }
  return {
    title: title.replace(/[,(]\s*$/, '').trim(),
    by: by?.replace(/^\(|\)$/g, '').replace(/[,\s]+$/, '').trim() || undefined,
    date: date ? (date.end ?? date.start) : undefined,
    url: url ? withScheme(url) : undefined,
  };
}

function toCertificate(line: string): Certificate {
  const { title, by, date, url } = splitTitled(line);
  return { name: title, issuer: by, date, url };
}

function toAward(line: string): Award {
  const { title, by, date } = splitTitled(line);
  return { title, awarder: by, date };
}

// ---------------------------------------------------------------- entries (work, education, projects)

interface Entry {
  head: string[];
  /** Index in `head` of the line holding the date, if any. */
  dateAt: number;
  bullets: string[];
  para: string[];
  /** Left edge and font size of the first heading line; smallest size seen in the entry. */
  x: number;
  size: number;
  minSize: number;
}

const ENTRY_LABEL_RE =
  /^(key\s+)?(features|responsibilities|achievements|highlights|contributions|duties|tasks|deliverables|accomplishments)\s*:?$|^roles?\s*(&|and)\s*responsibilities\s*:?$|^(project\s+)?(description|details|summary)\s*:?$/i;

/** Split a section into entries: a few heading lines, then bullets or a paragraph. */
function entries(lines: TextLine[]): Entry[] {
  const out: Entry[] = [];
  let cur: Entry | null = null;
  let lastBullet: TextLine | null = null;

  const start = (text: string, line: TextLine) => {
    const dateAt = findRange(text) || findDate(text) ? 0 : -1;
    cur = { head: [text], dateAt, bullets: [], para: [], x: line.x, size: line.size, minSize: line.size };
    out.push(cur);
  };

  for (const line of lines) {
    const raw = line.text.trim();
    const text = clean(raw);
    if (!text) continue;
    const hasDate = !!(findRange(text) || (text.length < 100 && findDate(text)));
    // Sub-labels above an entry's bullets ("Key Features", "Responsibilities:") carry no data.
    if (cur && ENTRY_LABEL_RE.test(text)) continue;

    if (isBullet(text)) {
      const body = stripBullet(text);
      if (!cur) start(body, line);
      else (cur as Entry).bullets.push(body);
      lastBullet = line;
      continue;
    }

    const c = cur as Entry | null;
    // "Technologies: React, Node" under a project belongs to it, even after its bullets.
    if (c && TECH_RE.test(text)) {
      c.bullets.push(text);
      lastBullet = null;
      continue;
    }
    // A wrapped bullet: indented to the bullet's text, or starting in lower case.
    if (c && lastBullet && c.bullets.length && !hasDate &&
      ((line.x > lastBullet.x + 2 && line.x >= lastBullet.textX - 3) || /^[a-z(&]/.test(text))) {
      c.bullets[c.bullets.length - 1] += ` ${text}`;
      // Track where this wrapped line ends, for the "ran to the edge" test on the next line.
      lastBullet = { ...lastBullet, x1: line.x1 };
      continue;
    }
    // Indented lines without a bullet glyph are still bullets (some layouts draw no "•").
    if (c && !hasDate && line.x >= c.x + 6 && !isContactish(text) && c.head.length) {
      // The previous bullet line ran to the edge, so this line continues it.
      const right = colRight.get(`${line.page}:${line.col}`) ?? Infinity;
      const prevText = c.bullets[c.bullets.length - 1] ?? '';
      const prevFull =
        !!lastBullet &&
        !!prevText &&
        !/[.!?]$/.test(prevText) &&
        lastBullet.x1 + (text.split(' ')[0].length + 1) * line.size * 0.55 > right;
      if (prevFull) c.bullets[c.bullets.length - 1] += ` ${text}`;
      else c.bullets.push(text);
      lastBullet = { ...line, textX: line.x };
      continue;
    }
    lastBullet = null;
    // Another line in the entry title's (bigger) size, after smaller detail lines: the next entry.
    if (c && c.dateAt >= 0 && c.minSize < c.size - 0.3 && Math.abs(line.size - c.size) < 0.25) {
      start(raw, line);
      continue;
    }
    if (c) c.minSize = Math.min(c.minSize, line.size);

    if (!c) {
      start(raw, line);
      continue;
    }
    if (c.bullets.length || (c.para.length && !/^[a-z]/.test(text))) {
      start(raw, line);
      continue;
    }
    // Long lines after the heading lines are a description paragraph.
    if (c.dateAt >= 0 && text.length > 90) {
      c.para.push(text);
      continue;
    }
    if (c.para.length) {
      c.para.push(text);
      continue;
    }
    if (hasDate && c.dateAt >= 0) {
      // A second date means a new entry. If dates sit on the 2nd line of each entry, carry the
      // lines after this entry's date line over to the new one.
      const carry = c.head.splice(Math.max(c.dateAt + 1, c.head.length - c.dateAt));
      start(raw, line);
      const n = cur as unknown as Entry;
      n.head.unshift(...carry);
      n.dateAt = carry.length;
      continue;
    }
    if (c.head.length >= 4) {
      c.para.push(text);
      continue;
    }
    c.head.push(raw);
    if (hasDate && c.dateAt < 0) c.dateAt = c.head.length - 1;
  }
  return out;
}

interface Head {
  parts: string[];
  start?: string;
  end?: string;
  location?: string;
  url?: string;
}

/** Pull the date range, a location and a link out of an entry's heading lines; return the rest as parts. */
function readHead(e: Entry): Head {
  const head: Head = { parts: [] };
  for (const [i, line] of e.head.entries()) {
    let text = line;
    if (head.start === undefined && head.end === undefined) {
      const d = findRange(text) ?? findDate(text);
      if (d) {
        head.start = d.start;
        head.end = d.end;
        text = text.replace(d.match, '\t');
      }
    }
    const url = findUrls(text)[0];
    if (url) {
      head.url ??= withScheme(url);
      text = text.replace(url, '\t');
    }
    const ps = parts(text.replace(/\(\s*\)/g, ''));
    for (const [j, p] of ps.entries()) {
      // A "City, Region" part, unless it is the very first thing (likely "Company, City").
      if (!head.location && (i > 0 || j > 0) && isLocation(p) && !SCHOOL_WORDS.test(p) && !ORG_WORDS.test(p)) {
        head.location = p;
      }
      else head.parts.push(p);
    }
  }
  // A lone start date with no end (e.g. "2023") is a finish date for education/projects.
  return head;
}

const ORG_WORDS =
  /\b(ltd|limited|inc|llc|llp|pvt|private|corp|corporation|company|co\.|technologies|technology|solutions|systems|services|software|labs|group|bank|consulting|consultancy|infotech|enterprises|industries|international|global|studio|agency|foundation|hospital|university|college|institute|school)\b/i;
const ROLE_WORDS =
  /\b(engineer|developer|manager|intern|internship|analyst|designer|consultant|lead|architect|specialist|associate|executive|officer|director|assistant|administrator|scientist|teacher|head|coordinator|representative|trainee|accountant|programmer|tester|technician|supervisor|founder|co-founder|ceo|cto|owner|freelancer|freelance|researcher|writer|editor|nurse|doctor|sales|marketing|support)\b/i;

function isPlace(t: string) {
  return (
    isLocation(t) ||
    (/^[\p{Lu}][\p{L}.' -]+$/u.test(t) && t.split(/\s+/).length <= 3 && !ROLE_WORDS.test(t) && !ORG_WORDS.test(t))
  );
}

function toWork(e: Entry): Work {
  const h = readHead(e);
  const [first, second, ...rest] = h.parts;
  let position: string | undefined = first;
  let name: string | undefined = second;
  // "Engineer at Acme" on one line.
  const at = position && !name ? /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(position) : null;
  if (at) [position, name] = [at[1], at[2]];
  // "Acme Ltd — Engineer": swap when the first part looks like a company and the second like a role.
  const role = (t?: string) => !!t && ROLE_WORDS.test(t);
  const org = (t?: string) => !!t && ORG_WORDS.test(t) && !role(t);
  // "Intern, XYZ Pvt Ltd" or "Acme Ltd, Engineer" in one part.
  const comma = position && !name ? /^([^,]+),\s*(.+)$/.exec(position) : null;
  if (comma && (role(comma[1]) || org(comma[2]) || org(comma[1]) || role(comma[2]))) [position, name] = [comma[1], comma[2]];
  if (position && name && (org(position) || (role(name) && !role(position)))) [position, name] = [name, position];
  if (position && !name && org(position)) [position, name] = [undefined, position];
  // A short capitalised part after the company ("Bengaluru", "Pune, India") is the location.
  let location = h.location;
  if (!location && rest.length && isPlace(rest[0])) location = rest.shift();
  const extra = rest.join(', ');
  return {
    position,
    name,
    location,
    url: h.url,
    startDate: h.start,
    endDate: h.end,
    summary: [extra, e.para.join(' ')].filter(Boolean).join(' ') || undefined,
    highlights: e.bullets.length ? e.bullets : undefined,
  };
}

const SCHOOL_WORDS =
  /\b(university|college|institute|institution|school|academy|iit|nit|iiit|iim|bits|polytechnic|vidyalaya|vidyapeeth|vidyapith|campus|faculty|kendriya|convent)\b/i;
const DEGREE_WORDS =
  /\b(b\.?\s?tech|m\.?\s?tech|b\.?\s?e\b|m\.?\s?e\b|b\.?\s?sc|m\.?\s?sc|bsc|msc|b\.?\s?com|m\.?\s?com|bca|mca|bba|mba|b\.?\s?a\b|m\.?\s?a\b|ph\.?\s?d|bachelor|bachelors|master|masters|diploma|doctorate|associate|class\s+(x|xii|10|12)|(10|12)th|ssc|hsc|cbse|icse|higher secondary|senior secondary|secondary|high school|intermediate|matriculation|puc|b\.?\s?pharm|m\.?\s?pharm|mbbs|llb|b\.?\s?arch|b\.?\s?des|m\.?\s?des|ca\b|cfa)\b/i;
const SCORE_RE =
  /\b(?:c?gpa|cpi|sgpa|percentage|score|grade|marks|aggregate)\s*[:\-–]?\s*[\d.]+\s*(?:\/\s*[\d.]+|%)?|\b[\d.]+\s*(?:\/\s*\d+\s*)?(?:c?gpa|cpi|sgpa)\b|\b\d{1,3}(?:\.\d+)?\s*%/i;
const COURSES_RE = /^(?:relevant\s+)?(?:courses|coursework|subjects)\s*:\s*(.+)$/i;

function toEducation(e: Entry): Education {
  const h = readHead(e);
  let score: string | undefined;
  let courses: string[] | undefined;
  const partsLeft: string[] = [];
  const expanded = h.parts.flatMap((p) => {
    // "Master of Business Administration, University of Texas, 2015" in one part.
    const chunks = p.split(/,\s*/);
    const si = chunks.findIndex((c) => SCHOOL_WORDS.test(c));
    return si > 0 && DEGREE_WORDS.test(chunks.slice(0, si).join(' '))
      ? [chunks.slice(0, si).join(', '), chunks.slice(si).join(', ')]
      : [p];
  });
  for (const p of [...expanded, ...e.bullets, ...e.para]) {
    const c = COURSES_RE.exec(p);
    if (c && !courses) {
      courses = splitList(c[1]);
      continue;
    }
    const m = SCORE_RE.exec(p);
    if (m && !score) {
      score = m[0].trim();
      const restText = p.replace(m[0], '').replace(/^[\s,|:–—-]+|[\s,|:–—-]+$/g, '');
      if (restText) partsLeft.push(restText);
    } else partsLeft.push(p);
  }
  const fromHead = partsLeft.slice(0, expanded.length + 1);
  let institution = fromHead.find((p) => SCHOOL_WORDS.test(p) && !DEGREE_WORDS.test(p));
  let degree = fromHead.find((p) => p !== institution && DEGREE_WORDS.test(p));
  const others = partsLeft.filter((p) => p !== institution && p !== degree);
  if (!institution && others.length) institution = others.shift();
  if (!degree && others.length) degree = others.shift();

  let studyType = degree;
  let area: string | undefined;
  if (degree) {
    const m =
      /^(.+?)\s+in\s+(.+)$/i.exec(degree) ??
      /^(.+),\s*([^,()]+)$/.exec(degree) ??
      /^([^(]+?)\s*\((.+)\)$/.exec(degree);
    if (m) [studyType, area] = [m[1].trim(), m[2].trim()];
  }
  return {
    institution,
    studyType,
    area,
    startDate: h.start,
    endDate: h.end,
    score,
    courses,
  };
}

const TECH_RE = /^(tech(?:nologies|nology| stack)?|stack|tools|built with|skills used)\s*[:\-–]\s*(.+)$/i;

function toProject(e: Entry): Project {
  const h = readHead(e);
  let keywords: string[] | undefined;
  const nameParts: string[] = [];
  // Projects have no location: "Arduino, IoT" only looked like "City, Region".
  const projectParts = h.location ? [h.parts[0], h.location, ...h.parts.slice(1)].filter(Boolean) : h.parts;
  for (const p of projectParts) {
    const t = TECH_RE.exec(p);
    if (t) keywords = splitList(t[2]);
    else nameParts.push(p);
  }
  const bullets: string[] = [];
  for (const b of e.bullets) {
    const t = TECH_RE.exec(b);
    if (t && !keywords) keywords = splitList(t[2]);
    else bullets.push(b);
  }
  // "Project name (React, Node)" → keywords from the brackets.
  let name = nameParts[0];
  const br = name ? /^(.+?)\s*\(([^)]+,[^)]+)\)$/.exec(name) : null;
  if (br && !keywords) {
    name = br[1];
    keywords = splitList(br[2]);
  }
  // A second part that is a short list ("Arduino, IoT") is the tech used.
  const second = nameParts[1];
  if (second && !keywords && /,/.test(second) && splitList(second).every((k) => k.split(/\s+/).length <= 3)) {
    keywords = splitList(second);
    nameParts.splice(1, 1);
  }
  const extra = nameParts.slice(1).join(' ');
  return {
    name,
    url: h.url,
    startDate: h.start,
    endDate: h.end,
    description: [extra, e.para.join(' ')].filter(Boolean).join(' ') || undefined,
    highlights: bullets.length ? bullets : undefined,
    keywords: keywords?.length ? keywords : undefined,
  };
}
