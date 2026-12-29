export interface Row {
  readonly from: number;
  readonly to: number;
  readonly indent: number;
}

const tab = 4;
const further = 4;
const goodEnds = new Set(" \t,;({[/");

const widthOf = (letter: string | undefined) => (letter === "\t" ? tab : 1);

function startOfText(text: string) {
  let at = 0;
  let width = 0;
  while (text[at] === " " || text[at] === "\t") {
    width += widthOf(text[at]);
    at += 1;
  }
  return width;
}

function endOfRow(text: string, from: number, columns: number) {
  let width = 0;
  let good = 0;
  let at = from;
  while (at < text.length) {
    width += widthOf(text[at]);
    if (width > columns) break;
    at += 1;
    if (goodEnds.has(text[at - 1] ?? "") && width > columns / 2) good = at;
  }
  if (at >= text.length - 1) return text.length;
  if (text[at] === " ") return at + 1;
  return good || Math.max(at, from + 1);
}

export function rowsOf(text: string, columns: number): readonly Row[] {
  const indent = Math.min(startOfText(text) + further, Math.floor(columns / 2));
  const rows: Row[] = [];
  let from = 0;
  do {
    const inset = rows.length === 0 ? 0 : indent;
    const to = endOfRow(text, from, columns - inset);
    rows.push({ from, to, indent: inset });
    from = to;
  } while (from < text.length);
  return rows;
}
