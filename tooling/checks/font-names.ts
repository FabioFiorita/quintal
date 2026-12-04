import { readFileSync } from "node:fs";

export const fontNameIds = { family: 1, postScript: 6, typographicFamily: 16 } as const;

export function fontName(file: URL, id: number): string | undefined {
  const font = readFileSync(file);
  const tables = font.readUInt16BE(4);
  for (let table = 0; table < tables; table += 1) {
    const entry = 12 + table * 16;
    if (font.toString("latin1", entry, entry + 4) !== "name") continue;
    const start = font.readUInt32BE(entry + 8);
    const strings = start + font.readUInt16BE(start + 4);
    for (let record = 0; record < font.readUInt16BE(start + 2); record += 1) {
      const at = start + 6 + record * 12;
      if (font.readUInt16BE(at + 6) !== id) continue;
      const offset = strings + font.readUInt16BE(at + 10);
      const text = Buffer.from(font.subarray(offset, offset + font.readUInt16BE(at + 8)));
      return font.readUInt16BE(at) === 1
        ? text.toString("latin1")
        : text.swap16().toString("utf16le");
    }
  }
  return undefined;
}

export function familyName(file: URL): string | undefined {
  return fontName(file, fontNameIds.typographicFamily) ?? fontName(file, fontNameIds.family);
}
