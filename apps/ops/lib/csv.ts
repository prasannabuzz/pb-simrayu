/** Reads a CSV file as rows of text. Handles quotes, commas or semicolons or tabs, and the mark Excel puts at the start. */
export function readCsv(file: string): string[][] {
  const text = file.replace(/^\uFEFF/, ''), first = text.slice(0, text.search(/\r?\n|$/));
  const comma = [',', ';', '\t'].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  const endRow = () => { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === comma) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  endRow();
  return rows;
}
/** The heading that looks most like one of these words, in order. -1 when none does. */
export const guess = (headings: string[], words: RegExp[]) => { for (const w of words) { const i = headings.findIndex((h) => w.test(h)); if (i >= 0) return i; } return -1; };
