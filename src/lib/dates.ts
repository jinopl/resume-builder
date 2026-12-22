const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** JSON Resume dates are ISO 8601: YYYY, YYYY-MM or YYYY-MM-DD. */
export const DATE_PATTERN = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;

export function isValidDate(value?: string): boolean {
  return !value || DATE_PATTERN.test(value.trim());
}

/** "2021-03" → "Mar 2021", "2021" → "2021". Unknown formats are shown as typed. */
export function formatDate(value?: string): string {
  if (!value) return '';
  const v = value.trim();
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(v);
  if (!m || !DATE_PATTERN.test(v)) return v;
  const [, year, month] = m;
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : year;
}

/** "2002-03-12" → "12/03/2002" (date of birth, day first). Shorter dates fall back to formatDate. */
export function formatFullDate(value?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value?.trim() ?? '');
  if (!m || !DATE_PATTERN.test(m[0])) return formatDate(value);
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** "14/04/1996" (day first) → "1996-04-14". Undefined unless it is a complete, real date. */
export function dmyToIso(text: string): string | undefined {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim());
  if (!m) return undefined;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return undefined;
  return date.toISOString().slice(0, 10);
}

/** "Mar 2021 – Present", "2018 – 2022", or a single date. */
export function formatRange(start?: string, end?: string, ongoingLabel = 'Present'): string {
  const s = formatDate(start);
  const e = formatDate(end);
  if (s && e) return `${s} – ${e}`;
  if (s) return `${s} – ${ongoingLabel}`;
  return e;
}
