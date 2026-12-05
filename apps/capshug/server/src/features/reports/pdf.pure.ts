export type PdfFont = "regular" | "bold";

export interface PdfText {
  kind: "text";
  x: number;
  y: number;
  size: number;
  font: PdfFont;
  text: string;
  gray: number;
}

export interface PdfLine {
  kind: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  gray: number;
}

export type PdfMark = PdfText | PdfLine;

export const a4 = { width: 595.28, height: 841.89 } as const;

const winAnsiExtras = new Map<number, number>([
  [0x20ac, 0x80],
  [0x201a, 0x82],
  [0x0192, 0x83],
  [0x201e, 0x84],
  [0x2026, 0x85],
  [0x2020, 0x86],
  [0x2021, 0x87],
  [0x02c6, 0x88],
  [0x2030, 0x89],
  [0x0160, 0x8a],
  [0x2039, 0x8b],
  [0x0152, 0x8c],
  [0x017d, 0x8e],
  [0x2018, 0x91],
  [0x2019, 0x92],
  [0x201c, 0x93],
  [0x201d, 0x94],
  [0x2022, 0x95],
  [0x2013, 0x96],
  [0x2014, 0x97],
  [0x02dc, 0x98],
  [0x2122, 0x99],
  [0x0161, 0x9a],
  [0x203a, 0x9b],
  [0x0153, 0x9c],
  [0x017e, 0x9e],
  [0x0178, 0x9f],
]);

const spaces = /[\t\n\r -​  　]/g;
const combiningMarks = /[̀-ͯ]/g;
const unknown = 0x3f;

function winAnsiCode(codePoint: number) {
  if ((codePoint >= 0x20 && codePoint <= 0x7e) || (codePoint >= 0xa0 && codePoint <= 0xff)) {
    return codePoint;
  }
  return winAnsiExtras.get(codePoint);
}

export function winAnsi(text: string): number[] {
  return Array.from(text.replace(spaces, " ")).flatMap((character) => {
    const code = winAnsiCode(character.codePointAt(0) ?? unknown);
    if (code !== undefined) return [code];
    const base = Array.from(character.normalize("NFD").replace(combiningMarks, ""))
      .map((part) => winAnsiCode(part.codePointAt(0) ?? unknown))
      .filter((part) => part !== undefined);
    return base.length > 0 ? base : [unknown];
  });
}

const regularWidths = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const boldWidths = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
  611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
  278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

const wideFallback = 1000;

function glyphWidth(code: number, font: PdfFont) {
  const widths = font === "bold" ? boldWidths : regularWidths;
  if (code >= 0x20 && code <= 0x7e) return widths[code - 0x20] ?? wideFallback;
  const base = String.fromCharCode(code).normalize("NFD").charCodeAt(0);
  if (base >= 0x41 && base <= 0x7a) return widths[base - 0x20] ?? wideFallback;
  if (code === 0x96) return 556;
  if (code === 0xb7 || code === 0xa0) return 278;
  return wideFallback;
}

export function textWidth(text: string, size: number, font: PdfFont) {
  return (winAnsi(text).reduce((total, code) => total + glyphWidth(code, font), 0) * size) / 1000;
}

function splitWord(word: string, width: number, size: number, font: PdfFont) {
  const pieces: string[] = [];
  let piece = "";
  for (const character of word) {
    if (piece !== "" && textWidth(piece + character, size, font) > width) {
      pieces.push(piece);
      piece = "";
    }
    piece += character;
  }
  return piece === "" ? pieces : [...pieces, piece];
}

export function wrapText(text: string, width: number, size: number, font: PdfFont): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ").filter((part) => part !== "")) {
    const joined = line === "" ? word : `${line} ${word}`;
    if (textWidth(joined, size, font) <= width) {
      line = joined;
      continue;
    }
    if (line !== "") lines.push(line);
    const pieces = splitWord(word, width, size, font);
    line = pieces.pop() ?? "";
    lines.push(...pieces);
  }
  return line === "" ? lines : [...lines, line];
}

function literal(codes: readonly number[]) {
  const body = codes
    .map((code) => {
      if (code === 0x28 || code === 0x29 || code === 0x5c) return `\\${String.fromCharCode(code)}`;
      if (code >= 0x20 && code <= 0x7e) return String.fromCharCode(code);
      return `\\${code.toString(8).padStart(3, "0")}`;
    })
    .join("");
  return `(${body})`;
}

function utf16(text: string) {
  const units = [
    0xfeff,
    ...Array.from({ length: text.length }, (_, index) => text.charCodeAt(index)),
  ];
  return `<${units.map((unit) => unit.toString(16).padStart(4, "0")).join("")}>`;
}

const fontNames: Record<PdfFont, string> = { regular: "F1", bold: "F2" };

function number(value: number) {
  return String(Math.round(value * 100) / 100);
}

function contentOf(marks: readonly PdfMark[]) {
  return marks
    .map((mark) =>
      mark.kind === "text"
        ? `BT /${fontNames[mark.font]} ${number(mark.size)} Tf ${number(mark.gray)} g 1 0 0 1 ${number(mark.x)} ${number(mark.y)} Tm ${literal(winAnsi(mark.text))} Tj ET`
        : `${number(mark.gray)} G 0.5 w ${number(mark.x1)} ${number(mark.y1)} m ${number(mark.x2)} ${number(mark.y2)} l S`,
    )
    .join("\n");
}

export function pdfBytes(
  pages: readonly (readonly PdfMark[])[],
  title: string,
): Uint8Array<ArrayBuffer> {
  const pageIds = pages.map((_, index) => 5 + index * 2);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ...pages.flatMap((marks, index) => {
      const content = contentOf(marks);
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${a4.width} ${a4.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${(pageIds[index] ?? 0) + 1} 0 R >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ];
    }),
    `<< /Title ${utf16(title)} /Producer (Capshug) >>`,
  ];
  let file = "%PDF-1.4\n%âãÏÓ\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\n`;
  file += `startxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(file, (character) => character.charCodeAt(0));
}
