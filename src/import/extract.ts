import { getDocument } from '../lib/pdfjs';

/** One visual line of text in reading order. Gaps wider than a few spaces become a tab. */
export interface TextLine {
  text: string;
  /** Font size of the line's largest text, in PDF points. */
  size: number;
  /** Left edge of the line, and of its text after any bullet glyph; right edge. */
  x: number;
  textX: number;
  x1: number;
  page: number;
  /** Column on the page: 0 for a single column (or full-width text above columns), 1 left, 2 right. */
  col: number;
}

interface Item {
  str: string;
  x: number;
  y: number;
  w: number;
  size: number;
}

interface Segment {
  items: Item[];
  x0: number;
  x1: number;
  y: number;
  size: number;
}

/** Pages read from one file. More than this is not a resume. */
const MAX_PAGES = 6;

/** Read the text of a PDF as lines, column by column, page by page. Nothing leaves the browser. */
export async function extractLines(data: Uint8Array): Promise<TextLine[]> {
  const doc = await getDocument({ data, isEvalSupported: false }).promise;
  try {
    const lines: TextLine[] = [];
    const count = Math.min(doc.numPages, MAX_PAGES);
    for (let n = 1; n <= count; n++) {
      const page = await doc.getPage(n);
      const width = page.getViewport({ scale: 1 }).width;
      const content = await page.getTextContent();
      const items: Item[] = [];
      for (const it of content.items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const [a, b, c, d, e, f] = it.transform as number[];
        // Skip rotated text (watermarks, vertical labels).
        if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01) continue;
        const size = Math.abs(d) || Math.abs(a) || it.height || 10;
        items.push({ str: it.str, x: e, y: f, w: it.width, size });
      }
      lines.push(...pageLines(items, width, n));
    }
    return lines;
  } finally {
    await doc.destroy();
  }
}

/** Group items into rows, split rows at wide gaps, find columns, then read each column top to bottom. */
function pageLines(items: Item[], pageWidth: number, page: number): TextLine[] {
  // Rows: items whose baselines are within half a font size, top of the page first.
  items.sort((p, q) => q.y - p.y || p.x - q.x);
  const rows: Item[][] = [];
  for (const it of items) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - it.y) < Math.min(row[0].size, it.size) * 0.5) row.push(it);
    else rows.push([it]);
  }

  // Segments: runs of a row with no wide gap (a two-column layout or a right-aligned date splits a row).
  const segments: Segment[] = [];
  for (const row of rows) {
    row.sort((p, q) => p.x - q.x);
    let cur: Item[] = [];
    const flush = () => {
      if (!cur.length) return;
      const last = cur[cur.length - 1];
      segments.push({
        items: cur,
        x0: cur[0].x,
        x1: last.x + last.w,
        y: cur[0].y,
        size: Math.max(...cur.map((i) => i.size)),
      });
      cur = [];
    };
    for (const it of row) {
      const prev = cur[cur.length - 1];
      if (prev && it.x - (prev.x + prev.w) > Math.max(prev.size, it.size) * 2.5) flush();
      cur.push(it);
    }
    flush();
  }

  const gutter = findGutter(segments, pageWidth);
  // Full-width text (a banner header) first, then the left column, then the right.
  const columns = gutter === null ? [segments] : [
    segments.filter((s) => s.x0 < gutter && s.x1 > gutter),
    segments.filter((s) => s.x1 <= gutter),
    segments.filter((s) => s.x0 >= gutter),
  ];

  const out: TextLine[] = [];
  for (const [colIndex, col] of columns.entries()) {
    // Re-join segments of the same row within a column; a wide gap becomes a tab.
    col.sort((p, q) => q.y - p.y || p.x0 - q.x0);
    let row: Segment[] = [];
    const flush = () => {
      if (!row.length) return;
      row.sort((p, q) => p.x0 - q.x0);
      const text = row.map(segmentText).join('\t').replace(/[  ]+/g, ' ').trim();
      if (text) {
        const first = row[0].items;
        const bullet = BULLET_ONLY.test(first[0].str.trim()) && first.length > 1;
        out.push({
          text,
          size: Math.max(...row.map((s) => s.size)),
          x: row[0].x0,
          textX: bullet ? first[1].x : row[0].x0,
          x1: row[row.length - 1].x1,
          page,
          col: colIndex,
        });
      }
      row = [];
    };
    for (const seg of col) {
      if (row.length && Math.abs(row[0].y - seg.y) >= Math.min(row[0].size, seg.size) * 0.5) flush();
      row.push(seg);
    }
    flush();
  }
  return out;
}

const BULLET_ONLY = /^[•●▪◦‣∙·■□➢►▶✓✔\-*–-]$/;

function segmentText(seg: Segment): string {
  let text = '';
  let end = -Infinity;
  for (const it of seg.items) {
    const gap = it.x - end;
    // A wide gap inside a run (skill "chips", a label and its value) becomes a tab.
    if (text && gap > it.size * 1.2) text = text.trimEnd() + '\t';
    else if (text && gap > it.size * 0.15 && !/\s$/.test(text) && !/^\s/.test(it.str)) text += ' ';
    text += it.str;
    end = it.x + it.w;
  }
  return text;
}

/**
 * A vertical gap that no text crosses, with plenty of text on both sides, means two columns
 * (sidebar layouts). Returns its x position, or null for a single column.
 */
function findGutter(segments: Segment[], pageWidth: number): number | null {
  if (segments.length < 12) return null;
  let best: { x: number; balance: number } | null = null;
  for (let x = pageWidth * 0.2; x <= pageWidth * 0.75; x += 4) {
    let left = 0;
    let right = 0;
    let crossing = 0;
    // Right-aligned dates also leave a gap: a real column holds more than dates.
    let leftText = 0;
    let rightText = 0;
    for (const s of segments) {
      const text = segmentText(s);
      const words = !/(19|20)\d{2}|present|current/i.test(text) || text.length > 26;
      if (s.x1 <= x) {
        left++;
        if (words) leftText++;
      } else if (s.x0 >= x) {
        right++;
        if (words) rightText++;
      } else crossing++;
    }
    if (leftText < 4 || rightText < 4) continue;
    // A few full-width lines are fine (a banner header); real columns have almost none.
    if (crossing > Math.max(2, segments.length * 0.08) || left < 6 || right < 6) continue;
    const balance = Math.min(left, right);
    if (!best || balance > best.balance) best = { x, balance };
  }
  return best ? best.x : null;
}
